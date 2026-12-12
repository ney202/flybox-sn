import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { LIMITS } from "./file-signature";
import { logger } from "./logger";

/**
 * Stockage externe des médias : Cloudinary.
 * - Les fichiers ne sont JAMAIS stockés dans PostgreSQL : la base ne garde
 *   que l'URL, l'identifiant, le type, la taille, les dimensions et l'ordre.
 * - Photos/vidéos produits : envoi direct navigateur → Cloudinary avec une
 *   signature générée ici (admin uniquement), puis VÉRIFICATION serveur via
 *   l'API Cloudinary (format et poids réels) avant enregistrement.
 * - Preuves de paiement clients : transitent par le serveur (≤ 4 Mo), dont
 *   les octets sont vérifiés avant l'envoi.
 */

export function storageConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = process.env.CLOUDINARY_FOLDER || "flybox-sn";
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret, folder } : null;
}

export const isStorageConfigured = () => storageConfig() !== null;

function sign(params: Record<string, string | number>, secret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(toSign + secret).digest("hex");
}

export const ALLOWED_FORMATS = {
  image: ["jpg", "jpeg", "png", "webp", "avif"],
  video: ["mp4", "webm", "mov"],
};

/** Paramètres signés pour un envoi direct depuis le navigateur. */
export function createUploadSignature(kind: "image" | "video") {
  const cfg = storageConfig();
  if (!cfg) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  const params = {
    allowed_formats: ALLOWED_FORMATS[kind].join(","),
    folder: `${cfg.folder}/products/${kind}s`,
    timestamp,
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${kind}/upload`,
    apiKey: cfg.apiKey,
    ...params,
    signature: sign(params, cfg.apiSecret),
  };
}

type CloudinaryResource = {
  public_id: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  secure_url: string;
  resource_type: string;
  duration?: number;
};

function authHeader(cfg: NonNullable<ReturnType<typeof storageConfig>>) {
  return "Basic " + Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString("base64");
}

/**
 * Vérifie côté serveur un média envoyé directement à Cloudinary :
 * il doit exister dans NOTRE dossier, avoir un format autorisé et une taille
 * acceptable. Sinon il est supprimé et une erreur est levée.
 */
export async function verifyUploadedMedia(kind: "image" | "video", publicId: string) {
  const cfg = storageConfig();
  if (!cfg) throw new Error("Stockage non configuré");
  if (!publicId.startsWith(`${cfg.folder}/products/`)) throw new Error("Fichier hors du dossier autorisé");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cfg.cloudName}/resources/${kind}/upload/${encodeURIComponent(publicId).replace(/%2F/g, "/")}`,
    { headers: { Authorization: authHeader(cfg) }, cache: "no-store" },
  );
  if (!res.ok) throw new Error("Fichier introuvable sur le stockage");
  const r = (await res.json()) as CloudinaryResource;

  const maxBytes = kind === "image" ? LIMITS.imageBytes : LIMITS.videoBytes;
  const okFormat = ALLOWED_FORMATS[kind].includes(r.format?.toLowerCase());
  if (!okFormat || r.bytes > maxBytes) {
    await deleteMedia(kind, publicId);
    throw new Error(!okFormat ? "Format de fichier non autorisé" : "Fichier trop volumineux");
  }
  const mime =
    kind === "image"
      ? `image/${r.format === "jpg" ? "jpeg" : r.format}`
      : r.format === "mov"
        ? "video/quicktime"
        : `video/${r.format}`;
  return {
    url: r.secure_url,
    storageId: r.public_id,
    mimeType: mime,
    bytes: r.bytes,
    width: r.width ?? null,
    height: r.height ?? null,
    durationSec: r.duration ? Math.round(r.duration) : null,
  };
}

export async function deleteMedia(kind: "image" | "video", publicId: string) {
  const cfg = storageConfig();
  if (!cfg) return;
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp };
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: cfg.apiKey,
    signature: sign(params, cfg.apiSecret),
  });
  await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/${kind}/destroy`, { method: "POST", body }).catch((e) =>
    logger.warn("[storage] suppression impossible", e),
  );
}

/** Envoi serveur → Cloudinary d'un petit fichier déjà vérifié (preuve de paiement). */
export async function uploadBuffer(buffer: Buffer, mime: string, subfolder: string) {
  const cfg = storageConfig();
  if (!cfg) throw new Error("Stockage non configuré");
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `${cfg.folder}/${subfolder}`;
  // Identifiant aléatoire non devinable (l'URL n'est communiquée qu'à l'admin).
  const publicId = randomBytes(18).toString("base64url");
  const params = { folder, public_id: publicId, timestamp };
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mime }));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("timestamp", String(timestamp));
  form.append("api_key", cfg.apiKey);
  form.append("signature", sign(params, cfg.apiSecret));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: "POST", body: form });
  if (!res.ok) {
    logger.error("[storage] échec envoi", await res.text().catch(() => ""));
    throw new Error("Échec de l'envoi du fichier");
  }
  const r = (await res.json()) as CloudinaryResource;
  return { url: r.secure_url, storageId: r.public_id };
}

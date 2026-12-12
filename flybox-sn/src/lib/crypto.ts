import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, scryptSync } from "node:crypto";

/**
 * Primitives cryptographiques serveur.
 *
 * Toutes les clés dérivent de `AUTH_SECRET` (variable d'environnement, jamais
 * dans le code source ni exposée au navigateur). En production, définissez une
 * valeur forte et secrète (≥ 32 caractères aléatoires).
 */
function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("AUTH_SECRET manquant ou trop court (≥ 32 caractères recommandés). Voir .env.example.");
  }
  return s;
}

/** Clé AES-256 dérivée de AUTH_SECRET (séparée des clés HMAC par un domaine). */
function aesKey(): Buffer {
  return scryptSync(authSecret(), "flybox-aes-gcm-v1", 32);
}

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

/** Jeton aléatoire URL-safe (par défaut 32 octets = 256 bits). */
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString("base64url");

/** Comparaison à temps constant de deux chaînes. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// --- Chiffrement symétrique (secret TOTP au repos) : AES-256-GCM -------------

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", aesKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(payload: string): string {
  const [v, ivB, tagB, dataB] = payload.split(".");
  if (v !== "v1" || !ivB || !tagB || !dataB) throw new Error("Format de secret chiffré invalide");
  const decipher = createDecipheriv("aes-256-gcm", aesKey(), Buffer.from(ivB, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataB, "base64url")), decipher.final()]).toString("utf8");
}

// --- Jetons signés et à durée de vie limitée (ex. étape 2FA en attente) ------

/**
 * Crée un jeton signé (HMAC-SHA256) contenant une charge utile JSON et une
 * expiration. Utilisé pour l'état « mot de passe validé, 2FA en attente »
 * entre les deux étapes de connexion — sans créer de session complète.
 */
export function signToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = { ...payload, exp: Date.now() + ttlSeconds * 1000 };
  const data = Buffer.from(JSON.stringify(body)).toString("base64url");
  const sig = createHmac("sha256", authSecret()).update("tok.v1." + data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyToken<T = Record<string, unknown>>(token: string): T | null {
  const [data, sig] = (token || "").split(".");
  if (!data || !sig) return null;
  const expected = createHmac("sha256", authSecret()).update("tok.v1." + data).digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const body = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (typeof body.exp !== "number" || body.exp < Date.now()) return null;
    return body as T;
  } catch {
    return null;
  }
}

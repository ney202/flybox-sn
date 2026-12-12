/**
 * Détection du type RÉEL d'un fichier par ses premiers octets (« magic bytes »),
 * indépendamment de l'extension ou du type MIME déclaré par le navigateur.
 * Utilisable côté client (pré-contrôle) et côté serveur (contrôle autoritaire).
 */
export type DetectedType =
  | { kind: "image"; mime: "image/jpeg" | "image/png" | "image/webp" | "image/avif" }
  | { kind: "video"; mime: "video/mp4" | "video/webm" | "video/quicktime" }
  | { kind: "pdf"; mime: "application/pdf" };

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.slice(start, start + len));

export function detectFileType(bytes: Uint8Array): DetectedType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { kind: "image", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG") return { kind: "image", mime: "image/png" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return { kind: "image", mime: "image/webp" };
  if (ascii(bytes, 0, 4) === "%PDF") return { kind: "pdf", mime: "application/pdf" };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { kind: "video", mime: "video/webm" };
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (brand === "avif" || brand === "avis") return { kind: "image", mime: "image/avif" };
    if (brand === "qt  ") return { kind: "video", mime: "video/quicktime" };
    return { kind: "video", mime: "video/mp4" };
  }
  return null;
}

export const LIMITS = {
  imageBytes: 8 * 1024 * 1024, // 8 Mo
  videoBytes: 100 * 1024 * 1024, // 100 Mo (envoi direct navigateur → Cloudinary)
  proofBytes: 4 * 1024 * 1024, // 4 Mo (preuve de paiement, via le serveur)
};

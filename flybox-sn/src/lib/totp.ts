import "server-only";
import { Secret, TOTP } from "otpauth";
import QRCode from "qrcode";
import { randomBytes } from "node:crypto";
import { sha256 } from "./crypto";

/**
 * Authentification à deux facteurs par TOTP (RFC 6238), compatible Google
 * Authenticator, Authy, etc. Le secret est généré ici et stocké CHIFFRÉ
 * (voir crypto.ts / schema). Aucune dépendance native.
 */
const ISSUER = "FLYBOX SN";

function build(secretBase32: string, label: string): TOTP {
  return new TOTP({
    issuer: ISSUER,
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
}

/** Génère un nouveau secret TOTP (base32). */
export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

/** URI otpauth:// à encoder dans le QR code. */
export function totpUri(secretBase32: string, accountLabel: string): string {
  return build(secretBase32, accountLabel).toString();
}

/** QR code (data URL PNG) pour l'URI otpauth. */
export async function totpQrDataUrl(secretBase32: string, accountLabel: string): Promise<string> {
  return QRCode.toDataURL(totpUri(secretBase32, accountLabel), { margin: 1, width: 220 });
}

/**
 * Vérifie un code TOTP. Fenêtre ±1 période (±30 s) pour tolérer le décalage
 * d'horloge. Retourne true si le code est valide.
 */
export function verifyTotp(secretBase32: string, token: string): boolean {
  const clean = (token || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const delta = build(secretBase32, ISSUER).validate({ token: clean, window: 1 });
  return delta !== null;
}

// --- Codes de récupération --------------------------------------------------

/** Génère `count` codes de récupération lisibles (ex. 4F7K-9QX2-M3PA). */
export function generateRecoveryCodes(count = 10): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans O/0/I/1
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = randomBytes(12);
    const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
    codes.push(`${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`);
  }
  return codes;
}

/** Normalise un code saisi (majuscules, tirets) pour comparaison. */
export function normalizeRecoveryCode(input: string): string {
  const raw = (input || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return raw.length === 12 ? `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}` : raw;
}

/** Hachage d'un code de récupération (code à haute entropie → SHA-256). */
export function hashRecoveryCode(code: string): string {
  return sha256(normalizeRecoveryCode(code));
}

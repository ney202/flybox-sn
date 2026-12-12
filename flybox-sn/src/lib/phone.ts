/**
 * Numéros sénégalais (indicatif +221, 9 chiffres).
 * - Mobiles : 70, 71, 75, 76, 77, 78 (Expresso, Free, Orange, Promobile...)
 * - Fixes   : 33
 * Accepte : "77 123 45 67", "+221771234567", "00221 77 123 45 67", "221771234567".
 */
const VALID_PREFIXES = ["70", "71", "75", "76", "77", "78", "33"];

export function normalizeSenegalPhone(input: string): string | null {
  let digits = (input || "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 12 && digits.startsWith("221")) digits = digits.slice(3);
  if (!/^\d{9}$/.test(digits)) return null;
  if (!VALID_PREFIXES.includes(digits.slice(0, 2))) return null;
  return `+221${digits}`;
}

export function isValidSenegalPhone(input: string): boolean {
  return normalizeSenegalPhone(input) !== null;
}

/** "+221771234567" → "77 123 45 67" */
export function formatSenegalPhone(e164: string): string {
  const n = normalizeSenegalPhone(e164);
  if (!n) return e164;
  const d = n.slice(4);
  return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
}

/**
 * Normalise un numéro international quelconque pour wa.me (chiffres uniquement).
 * Un numéro sénégalais à 9 chiffres reçoit l'indicatif 221.
 */
export function toWhatsAppDigits(input: string): string | null {
  const sn = normalizeSenegalPhone(input);
  if (sn) return sn.slice(1);
  let digits = (input || "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

export function whatsappLink(input: string, text?: string): string | null {
  const d = toWhatsAppDigits(input);
  if (!d) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telLink(input: string): string | null {
  const sn = normalizeSenegalPhone(input);
  if (sn) return `tel:${sn}`;
  const d = toWhatsAppDigits(input);
  return d ? `tel:+${d}` : null;
}

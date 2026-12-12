import "server-only";
import { argon2id, argon2Verify } from "hash-wasm";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * Hachage des mots de passe avec **Argon2id** (recommandation OWASP), via
 * `hash-wasm` (WebAssembly pur : aucune compilation native, fonctionne
 * partout, y compris Windows).
 *
 * Compatibilité : les hachages **bcrypt** créés par les versions précédentes
 * restent vérifiables ; à la première connexion réussie, le mot de passe est
 * re-haché en Argon2id (voir `needsRehash`). Aucune réinitialisation forcée,
 * aucun compte existant écrasé.
 *
 * Paramètres Argon2id (coût mémoire 19 Mo, 2 passes, parallélisme 1) :
 * conformes aux recommandations OWASP 2024 pour une usage interactif.
 */
const ARGON2_OPTIONS = {
  parallelism: 1,
  iterations: 3,
  memorySize: 19456, // Kio (~19 Mo)
  hashLength: 32,
  outputType: "encoded" as const,
};

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return argon2id({ password, salt, ...ARGON2_OPTIONS });
}

/** Vérifie un mot de passe contre un hachage Argon2id OU bcrypt (legacy). */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    if (hash.startsWith("$argon2")) {
      return await argon2Verify({ password, hash });
    }
    if (hash.startsWith("$2")) {
      // Hachage bcrypt hérité : toujours accepté, migré ensuite (needsRehash).
      return await bcrypt.compare(password, hash);
    }
    return false;
  } catch {
    return false;
  }
}

/** true si le hachage n'est pas en Argon2id (à migrer après connexion). */
export function needsRehash(hash: string): boolean {
  return !hash.startsWith("$argon2");
}

/**
 * Politique de robustesse du mot de passe (vérifiée côté serveur).
 * Retourne un message d'erreur, ou null si le mot de passe est valide.
 */
export function passwordPolicyError(pw: string): string | null {
  if (typeof pw !== "string" || pw.length < 12) return "Le mot de passe doit contenir au moins 12 caractères.";
  if (pw.length > 200) return "Le mot de passe est trop long (200 caractères maximum).";
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  if (classes < 3) return "Le mot de passe doit combiner au moins 3 types : minuscules, majuscules, chiffres, symboles.";
  if (/^(.)\1+$/.test(pw)) return "Le mot de passe est trop simple.";
  const common = ["password", "motdepasse", "flybox", "azerty", "qwerty", "123456", "admin", "000000", "111111"];
  const low = pw.toLowerCase();
  if (common.some((c) => low.includes(c))) return "Le mot de passe contient un terme trop courant ou prévisible.";
  return null;
}

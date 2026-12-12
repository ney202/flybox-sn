import "server-only";
import { prisma } from "./db";
import { sha256, randomToken } from "./crypto";
import { hashPassword, passwordPolicyError } from "./password";
import { revokeUserSessions } from "./auth";
import { audit } from "./audit";

/**
 * Réinitialisation de mot de passe par jeton :
 *  - jeton aléatoire 256 bits, à usage unique, expirant en 1 h ;
 *  - stocké uniquement sous forme hachée (SHA-256) ;
 *  - le jeton en clair n'est jamais écrit en base ni dans les logs.
 *
 * La livraison du lien se fait par un canal sûr : commande serveur
 * (`npm run admin:reset-password`) aujourd'hui, e-mail signé plus tard.
 */
const TTL_MS = 60 * 60_000;

/** Crée un jeton et renvoie sa valeur EN CLAIR (à transmettre une seule fois). */
export async function createResetToken(userId: string, ip?: string): Promise<string> {
  const token = randomToken(32);
  await prisma.$transaction([
    // Invalide les éventuels jetons précédents non utilisés.
    prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MS), ipAddress: ip },
    }),
  ]);
  return token;
}

/** Consomme un jeton et change le mot de passe. Révoque toutes les sessions. */
export async function consumeResetToken(token: string, newPassword: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const policy = passwordPolicyError(newPassword);
  if (policy) return { ok: false, error: policy };

  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { select: { id: true } } } });
  if (!row || row.usedAt || row.expiresAt < new Date()) {
    return { ok: false, error: "Ce lien de réinitialisation est invalide ou expiré." };
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash, passwordChangedAt: new Date() } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
  ]);
  await revokeUserSessions(row.userId); // toutes les sessions déconnectées
  await audit({ userId: row.userId, action: "PASSWORD_RESET", entityType: "User", entityId: row.userId });
  return { ok: true };
}

/** Vérifie si un jeton est exploitable (pour afficher le formulaire). */
export async function isResetTokenValid(token: string): Promise<boolean> {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) }, select: { usedAt: true, expiresAt: true } });
  return !!row && !row.usedAt && row.expiresAt > new Date();
}

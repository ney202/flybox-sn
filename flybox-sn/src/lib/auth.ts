import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { dbRead } from "./db-retry";
import { sha256, randomToken } from "./crypto";
import { verifyPassword } from "./password";

export const SESSION_COOKIE = "fbx_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours

/**
 * Crée une session serveur et pose le cookie httpOnly.
 * Le cookie ne contient qu'un jeton aléatoire ; seul son hachage SHA-256 est
 * stocké en base. Un identifiant transmis par le navigateur ne confère donc
 * aucun privilège : la validité est toujours vérifiée côté serveur.
 * Retourne l'id de session créé (pour pouvoir épargner la session courante
 * lors d'une révocation « toutes les autres »).
 */
export async function createSession(userId: string, meta: { ip?: string; userAgent?: string | null }): Promise<string> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const session = await prisma.session.create({
    data: { tokenHash: sha256(token), userId, expiresAt, ipAddress: meta.ip, userAgent: meta.userAgent ?? undefined },
    select: { id: true },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return session.id;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } }).catch(() => undefined);
  jar.delete(SESSION_COOKIE);
}

/** Id de la session courante (à partir du cookie), ou null. */
export async function currentSessionId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, select: { id: true } }).catch(() => null);
  return s?.id ?? null;
}

/** Révoque toutes les sessions d'un utilisateur, en épargnant éventuellement l'une d'elles. */
export async function revokeUserSessions(userId: string, exceptSessionId?: string) {
  await prisma.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { NOT: { id: exceptSessionId } } : {}) },
  });
}

export type SessionUser = {
  id: string;
  email: string;
  username: string | null;
  name: string;
  role: "ADMIN" | "STAFF";
  twoFactorEnabled: boolean;
};

/**
 * Utilisateur courant (mis en cache pour la durée de la requête).
 * Retourne null si pas de session valide.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await dbRead(
    () =>
      prisma.session.findUnique({
        where: { tokenHash: sha256(token) },
        include: {
          user: { select: { id: true, email: true, username: true, name: true, role: true, isActive: true, twoFactorEnabled: true } },
        },
      }),
    { label: "session" },
  );
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  if (Date.now() - session.lastUsedAt.getTime() > 3600_000) {
    prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  const { id, email, username, name, role, twoFactorEnabled } = session.user;
  return { id, email, username, name, role, twoFactorEnabled };
});

/** Protection côté serveur des pages et actions d'administration. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/connexion");
  return user;
}

/** Variante pour les routes API : renvoie null au lieu de rediriger. */
export async function getAdminOrNull(): Promise<SessionUser | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}

/**
 * Ré-authentification (step-up) : vérifie le mot de passe courant de
 * l'utilisateur connecté avant une opération sensible (changement d'identifiant,
 * activation/désactivation 2FA, révocation de sessions…).
 */
export async function verifyCurrentPassword(userId: string, password: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) return false;
  return verifyPassword(password, user.passwordHash);
}

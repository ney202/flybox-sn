"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { dbRead, isDatabaseUnavailable } from "@/lib/db-retry";
import {
  createSession,
  destroySession,
} from "@/lib/auth";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/password";
import { decryptSecret, signToken, verifyToken } from "@/lib/crypto";
import { verifyTotp, hashRecoveryCode } from "@/lib/totp";
import { checkThrottles, registerFailure, clearFailures, sleep } from "@/lib/bruteforce";
import { audit } from "@/lib/audit";
import { getClientIp, getUserAgent } from "@/lib/request";

export type FormState = { error?: string; ok?: string } | null;

const PENDING_2FA_COOKIE = "fbx_2fa";

// Hachage factice (Argon2id) : même temps de réponse que l'identifiant existe
// ou non → protège contre l'énumération des comptes par mesure du temps.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("flybox-dummy-password-constant-time"));

const GENERIC_ERROR = "Identifiant ou mot de passe incorrect.";

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

/**
 * ÉTAPE 1 — Vérifie l'identifiant (username OU e-mail) et le mot de passe.
 * - Messages d'erreur génériques (anti-énumération).
 * - Temporisation progressive + verrouillage (anti-force brute).
 * - Si la 2FA est active : ne crée PAS de session, demande le code TOTP.
 */
export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ identifier: formData.get("identifier"), password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR };
  const identifier = parsed.data.identifier.toLowerCase();
  const { password } = parsed.data;
  const ip = await getClientIp();
  const keyId = `login:${ip}:${identifier}`;
  const keyIp = `login-ip:${ip}`;

  try {
    const throttle = await checkThrottles([keyId, keyIp]);
    if (throttle.blocked) {
      return { error: `Trop de tentatives. Réessayez dans ${formatWait(throttle.retryAfterSec)}.` };
    }

    const user = await dbRead(
      () =>
        prisma.user.findFirst({
          where: { OR: [{ email: identifier }, { username: identifier }] },
          select: { id: true, passwordHash: true, isActive: true, twoFactorEnabled: true },
        }),
      { label: "connexion" },
    );

    const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid || !user.isActive) {
      const blocked = await registerFailure(keyId);
      await registerFailure(keyIp);
      await audit({ action: "LOGIN_FAILED", entityType: "User", details: { identifier }, ipAddress: ip });
      // Petite temporisation systématique + blocage progressif éventuel.
      await sleep(blocked > 0 ? Math.min(blocked, 1500) : 400);
      return { error: GENERIC_ERROR };
    }

    // Mot de passe correct : migration transparente bcrypt → Argon2id.
    if (needsRehash(user.passwordHash)) {
      const newHash = await hashPassword(password);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash: newHash } }).catch(() => undefined);
    }

    if (user.twoFactorEnabled) {
      // Étape intermédiaire : jeton signé de 5 min, aucune session créée.
      const jar = await cookies();
      jar.set(PENDING_2FA_COOKIE, signToken({ uid: user.id }, 300), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/admin",
        maxAge: 300,
      });
      await clearFailures(keyId);
      return { ok: "2fa" };
    }

    await finishLogin(user.id, ip);
  } catch (error) {
    if (isDatabaseUnavailable(error)) return { error: "Initialisation du serveur, veuillez réessayer dans quelques secondes." };
    throw error;
  }
  redirect("/admin");
}

const totpSchema = z.object({ code: z.string().trim().min(6).max(20) });

/**
 * ÉTAPE 2 — Vérifie le code TOTP (ou un code de récupération) puis ouvre la session.
 */
export async function verifyTwoFactorAction(_: FormState, formData: FormData): Promise<FormState> {
  const jar = await cookies();
  const pending = jar.get(PENDING_2FA_COOKIE)?.value;
  const payload = pending ? verifyToken<{ uid: string }>(pending) : null;
  if (!payload) return { error: "Session expirée. Recommencez la connexion." };

  const parsed = totpSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { error: "Code invalide." };
  const ip = await getClientIp();
  const key = `2fa:${ip}:${payload.uid}`;

  try {
    const throttle = await checkThrottles([key]);
    if (throttle.blocked) return { error: `Trop de tentatives. Réessayez dans ${formatWait(throttle.retryAfterSec)}.` };

    const user = await prisma.user.findUnique({
      where: { id: payload.uid },
      select: { id: true, twoFactorSecret: true, twoFactorEnabled: true, isActive: true },
    });
    if (!user || !user.isActive || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return { error: "Session expirée. Recommencez la connexion." };
    }

    const raw = parsed.data.code.replace(/\s/g, "");
    let accepted = false;

    if (/^\d{6}$/.test(raw)) {
      accepted = verifyTotp(decryptSecret(user.twoFactorSecret), raw);
    }
    // Sinon, tentative de code de récupération (usage unique).
    if (!accepted) {
      const codeHash = hashRecoveryCode(raw);
      const rc = await prisma.recoveryCode.findFirst({ where: { userId: user.id, codeHash, usedAt: null } });
      if (rc) {
        await prisma.recoveryCode.update({ where: { id: rc.id }, data: { usedAt: new Date() } });
        accepted = true;
        await audit({ userId: user.id, action: "2FA_RECOVERY_USED", entityType: "User", entityId: user.id, ipAddress: ip });
      }
    }

    if (!accepted) {
      const blocked = await registerFailure(key);
      await audit({ userId: user.id, action: "2FA_FAILED", entityType: "User", entityId: user.id, ipAddress: ip });
      await sleep(blocked > 0 ? Math.min(blocked, 1500) : 400);
      return { error: "Code de vérification incorrect." };
    }

    await clearFailures(key);
    jar.delete(PENDING_2FA_COOKIE);
    await finishLogin(user.id, ip);
  } catch (error) {
    if (isDatabaseUnavailable(error)) return { error: "Initialisation du serveur, veuillez réessayer dans quelques secondes." };
    throw error;
  }
  redirect("/admin");
}

async function finishLogin(userId: string, ip: string) {
  await createSession(userId, { ip, userAgent: await getUserAgent() });
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  await audit({ userId, action: "LOGIN", entityType: "User", entityId: userId, ipAddress: ip });
  await clearFailures(`login:${ip}`);
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/connexion");
}

function formatWait(sec: number): string {
  if (sec < 60) return `${sec} seconde${sec > 1 ? "s" : ""}`;
  const min = Math.ceil(sec / 60);
  return `${min} minute${min > 1 ? "s" : ""}`;
}

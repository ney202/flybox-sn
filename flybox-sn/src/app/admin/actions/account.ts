"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { currentSessionId, getCurrentUser, revokeUserSessions, verifyCurrentPassword } from "@/lib/auth";
import { hashPassword, passwordPolicyError } from "@/lib/password";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  totpQrDataUrl,
  verifyTotp,
} from "@/lib/totp";
import { audit } from "@/lib/audit";
import { getClientIp } from "@/lib/request";

export type ActionState = { error?: string; ok?: string } | null;

async function requireUser() {
  const me = await getCurrentUser();
  if (!me) throw new Error("UNAUTHENTICATED");
  return me;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

// --------------------------------------------------------------- Mot de passe
const pwSchema = z
  .object({ current: z.string().min(1), next: z.string().min(1).max(200), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "Les deux mots de passe ne correspondent pas.", path: ["confirm"] });

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = pwSchema.safeParse({ current: str(fd, "current"), next: str(fd, "next"), confirm: str(fd, "confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  if (!(await verifyCurrentPassword(me.id, parsed.data.current))) return { error: "Mot de passe actuel incorrect." };
  const policy = passwordPolicyError(parsed.data.next);
  if (policy) return { error: policy };

  await prisma.user.update({
    where: { id: me.id },
    data: { passwordHash: await hashPassword(parsed.data.next), passwordChangedAt: new Date() },
  });
  // Invalide toutes les AUTRES sessions (garde la session courante).
  await revokeUserSessions(me.id, (await currentSessionId()) ?? undefined);
  await audit({ userId: me.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: "Mot de passe modifié. Vos autres sessions ont été déconnectées." };
}

// ------------------------------------------------------------------- Username
const usernameSchema = z.object({
  current: z.string().min(1),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{3,30}$/, "3 à 30 caractères : lettres, chiffres, point, tiret, underscore."),
});

export async function changeUsernameAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = usernameSchema.safeParse({ current: str(fd, "current"), username: str(fd, "username") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nom d'utilisateur invalide." };
  if (!(await verifyCurrentPassword(me.id, parsed.data.current))) return { error: "Mot de passe actuel incorrect." };
  try {
    await prisma.user.update({ where: { id: me.id }, data: { username: parsed.data.username } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Ce nom d'utilisateur est déjà pris." };
    throw e;
  }
  await audit({ userId: me.id, action: "USERNAME_CHANGED", entityType: "User", entityId: me.id, details: { username: parsed.data.username }, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: "Nom d'utilisateur mis à jour." };
}

// ---------------------------------------------------------------------- Email
const emailSchema = z.object({ current: z.string().min(1), email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(200) });

export async function changeEmailAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const parsed = emailSchema.safeParse({ current: str(fd, "current"), email: str(fd, "email") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Adresse e-mail invalide." };
  if (!(await verifyCurrentPassword(me.id, parsed.data.current))) return { error: "Mot de passe actuel incorrect." };
  try {
    await prisma.user.update({ where: { id: me.id }, data: { email: parsed.data.email } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Cette adresse e-mail est déjà utilisée." };
    throw e;
  }
  await audit({ userId: me.id, action: "EMAIL_CHANGED", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: "Adresse e-mail mise à jour." };
}

// -------------------------------------------------------------------- 2FA
export type TwoFactorSetup = { error?: string; secret?: string; qr?: string; uri?: string };

/** Démarre l'activation 2FA : génère un secret (chiffré, non activé) et le QR. */
export async function begin2faAction(_: TwoFactorSetup, fd: FormData): Promise<TwoFactorSetup> {
  const me = await requireUser();
  if (me.twoFactorEnabled) return { error: "La 2FA est déjà activée." };
  if (!(await verifyCurrentPassword(me.id, str(fd, "current")))) return { error: "Mot de passe actuel incorrect." };
  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: me.id }, data: { twoFactorSecret: encryptSecret(secret), twoFactorEnabled: false } });
  const label = me.email;
  return { secret, uri: undefined, qr: await totpQrDataUrl(secret, label) };
}

export type Enable2faState = { error?: string; codes?: string[] } | null;

/** Confirme l'activation 2FA avec un premier code TOTP ; renvoie les codes de récupération (une seule fois). */
export async function enable2faAction(_: Enable2faState, fd: FormData): Promise<Enable2faState> {
  const me = await requireUser();
  if (me.twoFactorEnabled) return { error: "La 2FA est déjà activée." };
  const user = await prisma.user.findUnique({ where: { id: me.id }, select: { twoFactorSecret: true } });
  if (!user?.twoFactorSecret) return { error: "Recommencez l'activation de la 2FA." };
  const code = str(fd, "code").replace(/\s/g, "");
  if (!verifyTotp(decryptSecret(user.twoFactorSecret), code)) return { error: "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez." };

  const codes = generateRecoveryCodes(10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: me.id }, data: { twoFactorEnabled: true, twoFactorActivatedAt: new Date() } }),
    prisma.recoveryCode.deleteMany({ where: { userId: me.id } }),
    prisma.recoveryCode.createMany({ data: codes.map((c) => ({ userId: me.id, codeHash: hashRecoveryCode(c) })) }),
  ]);
  await audit({ userId: me.id, action: "2FA_ENABLED", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  // Pas de revalidatePath ici : il réinitialiserait l'état client et ferait
  // disparaître les codes de récupération renvoyés. Le composant recharge la
  // page lui-même une fois les codes enregistrés par l'administrateur.
  return { codes };
}

export async function disable2faAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  if (!me.twoFactorEnabled) return { error: "La 2FA n'est pas activée." };
  if (!(await verifyCurrentPassword(me.id, str(fd, "current")))) return { error: "Mot de passe actuel incorrect." };
  const user = await prisma.user.findUnique({ where: { id: me.id }, select: { twoFactorSecret: true } });
  const code = str(fd, "code").replace(/\s/g, "");
  if (!user?.twoFactorSecret || !verifyTotp(decryptSecret(user.twoFactorSecret), code)) {
    return { error: "Code de vérification incorrect." };
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: me.id }, data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorActivatedAt: null } }),
    prisma.recoveryCode.deleteMany({ where: { userId: me.id } }),
  ]);
  await audit({ userId: me.id, action: "2FA_DISABLED", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: "Authentification à deux facteurs désactivée." };
}

export type RecoveryState = { error?: string; codes?: string[] } | null;

export async function regenerateRecoveryCodesAction(_: RecoveryState, fd: FormData): Promise<RecoveryState> {
  const me = await requireUser();
  if (!me.twoFactorEnabled) return { error: "Activez d'abord la 2FA." };
  if (!(await verifyCurrentPassword(me.id, str(fd, "current")))) return { error: "Mot de passe actuel incorrect." };
  const codes = generateRecoveryCodes(10);
  await prisma.$transaction([
    prisma.recoveryCode.deleteMany({ where: { userId: me.id } }),
    prisma.recoveryCode.createMany({ data: codes.map((c) => ({ userId: me.id, codeHash: hashRecoveryCode(c) })) }),
  ]);
  await audit({ userId: me.id, action: "2FA_RECOVERY_REGENERATED", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  return { codes }; // idem : pas de revalidatePath (préserve l'affichage des codes)
}

// ------------------------------------------------------------------ Sessions
export async function revokeSessionAction(sessionId: string): Promise<{ ok: boolean }> {
  const me = await requireUser();
  await prisma.session.deleteMany({ where: { id: sessionId, userId: me.id } });
  await audit({ userId: me.id, action: "SESSION_REVOKED", entityType: "Session", entityId: sessionId, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: true };
}

export async function revokeOtherSessionsAction(): Promise<{ ok: boolean }> {
  const me = await requireUser();
  await revokeUserSessions(me.id, (await currentSessionId()) ?? undefined);
  await audit({ userId: me.id, action: "SESSIONS_REVOKED_OTHERS", entityType: "User", entityId: me.id, ipAddress: await getClientIp() });
  revalidatePath("/admin/securite");
  return { ok: true };
}

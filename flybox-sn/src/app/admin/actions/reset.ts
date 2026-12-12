"use server";

import { z } from "zod";
import { consumeResetToken } from "@/lib/reset";
import { checkThrottles, registerFailure, sleep } from "@/lib/bruteforce";
import { getClientIp } from "@/lib/request";

export type ResetState = { error?: string; ok?: boolean } | null;

const schema = z
  .object({ token: z.string().min(10).max(200), next: z.string().min(1).max(200), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "Les deux mots de passe ne correspondent pas.", path: ["confirm"] });

/** Consomme le jeton de réinitialisation et définit le nouveau mot de passe. */
export async function consumeResetAction(_: ResetState, fd: FormData): Promise<ResetState> {
  const parsed = schema.safeParse({ token: String(fd.get("token") ?? ""), next: String(fd.get("next") ?? ""), confirm: String(fd.get("confirm") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const ip = await getClientIp();
  const key = `reset:${ip}`;
  const throttle = await checkThrottles([key]);
  if (throttle.blocked) return { error: "Trop de tentatives. Réessayez plus tard." };

  const res = await consumeResetToken(parsed.data.token, parsed.data.next);
  if (!res.ok) {
    await registerFailure(key);
    await sleep(400);
    return { error: res.error };
  }
  return { ok: true };
}

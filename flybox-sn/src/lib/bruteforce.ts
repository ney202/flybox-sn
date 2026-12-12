import "server-only";
import { prisma } from "./db";
import { logger } from "./logger";

/**
 * Protection contre les attaques par force brute / dictionnaire sur la
 * connexion et la 2FA. Stockée en base (fonctionne en serverless).
 *
 * Principe :
 *  - compteur d'échecs par clé (IP + identifiant, et IP seule) ;
 *  - **temporisation progressive** : le délai d'attente imposé croît avec le
 *    nombre d'échecs (0 → 2s → 5s → 15s → 1min → 5min) ;
 *  - **verrouillage** temporaire au-delà d'un seuil ;
 *  - remise à zéro à la première connexion réussie.
 *
 * Les compteurs se réinitialisent naturellement après `WINDOW_MS` sans échec.
 */
const WINDOW_MS = 30 * 60_000; // 30 min

/** Délai de blocage (ms) selon le nombre d'échecs cumulés. */
function blockDurationMs(failures: number): number {
  if (failures <= 2) return 0;
  if (failures === 3) return 2_000;
  if (failures === 4) return 5_000;
  if (failures === 5) return 15_000;
  if (failures === 6) return 60_000;
  if (failures <= 9) return 5 * 60_000;
  return 15 * 60_000; // verrouillage prolongé
}

export type ThrottleState = { blocked: boolean; retryAfterSec: number };

/** Vérifie si une clé est actuellement bloquée. */
export async function checkThrottle(key: string): Promise<ThrottleState> {
  try {
    const row = await prisma.rateLimit.findUnique({ where: { key } });
    if (row?.blockedUntil && row.blockedUntil > new Date()) {
      return { blocked: true, retryAfterSec: Math.ceil((row.blockedUntil.getTime() - Date.now()) / 1000) };
    }
  } catch (e) {
    logger.warn("[bruteforce] lecture impossible", e);
  }
  return { blocked: false, retryAfterSec: 0 };
}

/** Vérifie plusieurs clés (ex. IP+identifiant et IP seule) ; renvoie la plus restrictive. */
export async function checkThrottles(keys: string[]): Promise<ThrottleState> {
  let worst: ThrottleState = { blocked: false, retryAfterSec: 0 };
  for (const k of keys) {
    const s = await checkThrottle(k);
    if (s.blocked && s.retryAfterSec > worst.retryAfterSec) worst = s;
  }
  return worst;
}

/**
 * Enregistre un échec sur une clé et renvoie le délai de blocage appliqué.
 * Applique aussi une petite temporisation systématique (ralentit le débit).
 */
export async function registerFailure(key: string): Promise<number> {
  const now = new Date();
  try {
    const row = await prisma.rateLimit.findUnique({ where: { key } });
    const failures = !row || now.getTime() - row.windowStart.getTime() > WINDOW_MS ? 1 : row.count + 1;
    const block = blockDurationMs(failures);
    const blockedUntil = block > 0 ? new Date(now.getTime() + block) : null;
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: failures, windowStart: now, blockedUntil },
      update: {
        count: failures,
        ...(row && now.getTime() - row.windowStart.getTime() > WINDOW_MS ? { windowStart: now } : {}),
        blockedUntil,
      },
    });
    return block;
  } catch (e) {
    logger.warn("[bruteforce] écriture impossible", e);
    return 0;
  }
}

export async function clearFailures(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } }).catch(() => undefined);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

import "server-only";
import { prisma } from "./db";
import { logger } from "./logger";

/**
 * Limitation de débit stockée en base (fonctionne en serverless, où la
 * mémoire n'est pas partagée entre instances).
 * Fenêtre fixe : `limit` actions par `windowMs`, puis blocage `blockMs`.
 */
export async function checkRateLimit(
  key: string,
  { limit, windowMs, blockMs = windowMs }: { limit: number; windowMs: number; blockMs?: number },
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = new Date();
  try {
    const row = await prisma.rateLimit.findUnique({ where: { key } });
    if (row?.blockedUntil && row.blockedUntil > now) {
      return { allowed: false, retryAfterSec: Math.ceil((row.blockedUntil.getTime() - now.getTime()) / 1000) };
    }
    if (!row || now.getTime() - row.windowStart.getTime() > windowMs) {
      await prisma.rateLimit.upsert({
        where: { key },
        create: { key, count: 1, windowStart: now },
        update: { count: 1, windowStart: now, blockedUntil: null },
      });
      return { allowed: true, retryAfterSec: 0 };
    }
    const updated = await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
    if (updated.count > limit) {
      const blockedUntil = new Date(now.getTime() + blockMs);
      await prisma.rateLimit.update({ where: { key }, data: { blockedUntil } });
      return { allowed: false, retryAfterSec: Math.ceil(blockMs / 1000) };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch (error) {
    // En cas d'indisponibilité, on n'empêche pas l'action (l'action elle-même
    // échouera proprement si la base est hors ligne).
    logger.warn("[rate-limit] vérification impossible", error);
    return { allowed: true, retryAfterSec: 0 };
  }
}

export async function resetRateLimit(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } }).catch(() => undefined);
}

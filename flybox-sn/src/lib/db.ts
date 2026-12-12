import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Client Prisma unique (singleton) — Prisma 7 + driver adapter `pg`.
 *
 * Pourquoi ce montage pour Neon (offre gratuite) :
 * - DATABASE_URL pointe vers le *pooler* Neon (PgBouncer, mode transaction) :
 *   de nombreuses instances serverless peuvent partager peu de connexions réelles.
 * - Le pool local reste PETIT (DB_POOL_MAX, 5 par défaut) : pas de pool excessif.
 * - `connectionTimeoutMillis` est assez long pour couvrir un démarrage à froid
 *   (réveil du compute Neon). C'est la première vraie connexion TCP qui
 *   déclenche le réveil natif de Neon : aucune requête artificielle permanente.
 * - Les connexions inactives sont fermées rapidement (`idleTimeoutMillis`)
 *   pour laisser Neon se mettre en veille normalement.
 * - Le singleton sur `globalThis` évite de créer une nouvelle instance
 *   PrismaClient à chaque rechargement à chaud en développement.
 */

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export const dbConfig = {
  connectTimeoutMs: num(process.env.DB_CONNECT_TIMEOUT_MS, 10_000),
  poolMax: num(process.env.DB_POOL_MAX, 5),
  maxRetries: num(process.env.DB_MAX_RETRIES, 4),
  baseDelayMs: num(process.env.DB_RETRY_BASE_DELAY_MS, 400),
  deadlineMs: num(process.env.DB_RETRY_DEADLINE_MS, 25_000),
};

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL n'est pas défini (voir .env.example).");
  }
  const adapter = new PrismaPg({
    connectionString,
    max: dbConfig.poolMax,
    connectionTimeoutMillis: dbConfig.connectTimeoutMs,
    idleTimeoutMillis: 10_000,
    // Évite qu'une requête bloquée retienne indéfiniment une connexion.
    statement_timeout: 20_000,
    query_timeout: 25_000,
    keepAlive: true,
  });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

type Client = ReturnType<typeof createClient>;
const g = globalThis as unknown as { __flyboxPrisma?: Client };

/** Instance partagée. La connexion est ouverte paresseusement à la 1re requête. */
export const prisma: Client = g.__flyboxPrisma ?? createClient();
if (process.env.NODE_ENV !== "production") g.__flyboxPrisma = prisma;

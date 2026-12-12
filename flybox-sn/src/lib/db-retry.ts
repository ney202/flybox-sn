import "server-only";
import { dbConfig } from "./db";
import { logger } from "./logger";

/**
 * Gestion commune des erreurs temporaires de connexion (réveil Neon, coupure
 * réseau, pooler saturé...). Utilisée par TOUTES les pages et routes API afin
 * de ne pas réécrire une logique différente à chaque endroit.
 *
 * Règle d'or :
 * - `dbRead()`  : pour les LECTURES uniquement → réessais automatiques
 *   avec backoff exponentiel + jitter, nombre max de tentatives et budget total.
 * - Les ÉCRITURES (commandes, paiements...) ne passent jamais par dbRead :
 *   elles utilisent des clés d'idempotence et vérifient l'état réel en base
 *   avant toute nouvelle tentative (voir src/lib/orders.ts).
 */

/** Codes Prisma liés à la disponibilité de la base. */
const PRISMA_TRANSIENT_CODES = new Set([
  "P1001", // Can't reach database server
  "P1002", // Database server reached but timed out
  "P1008", // Operations timed out
  "P1017", // Server has closed the connection
  "P2024", // Timed out fetching a new connection from the pool
  "P2028", // Transaction API error (souvent connexion perdue)
]);

/** Codes SQLSTATE PostgreSQL temporaires. */
const PG_TRANSIENT_SQLSTATE = new Set([
  "57P01", // admin_shutdown (compute Neon suspendu)
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now (démarrage en cours)
  "53300", // too_many_connections
  "53400", // configuration_limit_exceeded
  "08000", "08001", "08003", "08004", "08006", // connection_exception
  "40001", // serialization_failure
  "40P01", // deadlock_detected
]);

/** Types d'erreurs du driver adapter Prisma. */
const ADAPTER_TRANSIENT_KINDS = new Set([
  "DatabaseNotReachable",
  "ConnectionClosed",
  "SocketTimeout",
  "TooManyConnections",
  "TransactionWriteConflict",
]);

const NODE_TRANSIENT_CODES = new Set([
  "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EPIPE", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH",
]);

const MESSAGE_PATTERNS = [
  /can't reach database server/i,
  /connection terminated/i,
  /timeout exceeded when trying to connect/i,
  /connection timeout/i,
  /terminating connection/i,
  /server closed the connection/i,
  /couldn't connect to compute node/i,
  /compute node.*(starting|suspended|not available)/i,
  /endpoint is disabled/i,
  /the database system is starting up/i,
  /too many connections/i,
  /socket hang up/i,
  /connection (?:is )?(?:closed|reset)/i,
];

type ErrLike = {
  code?: unknown;
  name?: unknown;
  message?: unknown;
  cause?: unknown;
  kind?: unknown;
  originalCode?: unknown;
  meta?: unknown;
};

/** Parcourt l'erreur et ses causes imbriquées pour détecter une erreur temporaire. */
export function isTransientDbError(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== "object" || depth > 6) return false;
  const e = error as ErrLike;
  const code = typeof e.code === "string" ? e.code : undefined;
  const kind = typeof e.kind === "string" ? e.kind : undefined;

  if (code && (PRISMA_TRANSIENT_CODES.has(code) || PG_TRANSIENT_SQLSTATE.has(code) || NODE_TRANSIENT_CODES.has(code))) return true;
  if (typeof e.originalCode === "string" && PG_TRANSIENT_SQLSTATE.has(e.originalCode)) return true;
  if (kind && ADAPTER_TRANSIENT_KINDS.has(kind)) return true;
  if (e.name === "PrismaClientInitializationError") return true;

  const msg = typeof e.message === "string" ? e.message : "";
  if (msg && MESSAGE_PATTERNS.some((re) => re.test(msg))) return true;

  // Erreurs de driver adapter : la cause détaillée est souvent dans `cause` ou `meta`.
  if (e.cause && isTransientDbError(e.cause, depth + 1)) return true;
  if (e.meta && typeof e.meta === "object") {
    const meta = e.meta as Record<string, unknown>;
    if (meta.driverAdapterError && isTransientDbError(meta.driverAdapterError, depth + 1)) return true;
    if (meta.cause && isTransientDbError(meta.cause, depth + 1)) return true;
  }
  return false;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Délai exponentiel plafonné avec « full jitter ». */
export function backoffDelay(attempt: number, base = dbConfig.baseDelayMs, cap = 5_000) {
  const exp = Math.min(cap, base * 2 ** attempt);
  return Math.round(exp / 2 + Math.random() * (exp / 2));
}

export class DatabaseUnavailableError extends Error {
  readonly isDatabaseUnavailable = true;
  constructor(message = "Base de données momentanément indisponible", options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DatabaseUnavailableError";
  }
}

export function isDatabaseUnavailable(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    ((error as { isDatabaseUnavailable?: boolean }).isDatabaseUnavailable === true || isTransientDbError(error))
  );
}

interface RetryOptions {
  /** Libellé pour les journaux serveur. */
  label?: string;
  maxRetries?: number;
  deadlineMs?: number;
}

/**
 * Exécute une LECTURE avec réessais automatiques en cas d'erreur temporaire.
 * La première tentative déclenche naturellement le réveil de Neon ; les
 * suivantes attendent progressivement que le compute soit disponible.
 *
 * ⚠️ Ne jamais l'utiliser pour une écriture non idempotente.
 */
export async function dbRead<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const maxRetries = opts.maxRetries ?? dbConfig.maxRetries;
  const deadline = Date.now() + (opts.deadlineMs ?? dbConfig.deadlineMs);
  const label = opts.label ?? "lecture";
  let attempt = 0;

  for (;;) {
    try {
      const result = await fn();
      if (attempt > 0) logger.info(`[db] ${label} réussie après ${attempt} nouvelle(s) tentative(s)`);
      return result;
    } catch (error) {
      if (!isTransientDbError(error)) throw error;
      const delay = backoffDelay(attempt);
      if (attempt >= maxRetries || Date.now() + delay > deadline) {
        logger.error(`[db] ${label} : base indisponible après ${attempt + 1} tentative(s)`, error);
        throw new DatabaseUnavailableError(undefined, { cause: error });
      }
      logger.warn(`[db] ${label} : erreur temporaire (tentative ${attempt + 1}/${maxRetries + 1}), nouvel essai dans ${delay} ms`);
      await sleep(delay);
      attempt++;
    }
  }
}

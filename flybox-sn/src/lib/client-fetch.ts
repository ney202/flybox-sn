"use client";

/**
 * Appel API côté navigateur avec nouvelles tentatives automatiques pour les
 * erreurs TEMPORAIRES (réseau, 502/503/504 pendant le réveil de la base).
 * À n'utiliser avec `retries > 0` que pour des requêtes idempotentes
 * (lecture, ou écriture protégée par une clé d'idempotence).
 */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { retries?: number; onRetry?: (attempt: number) => void } = {},
): Promise<T> {
  const { retries = 3, onRetry, ...req } = init;
  let attempt = 0;
  for (;;) {
    let res: Response | null = null;
    try {
      res = await fetch(url, { ...req, headers: { "Content-Type": "application/json", ...(req.headers || {}) } });
    } catch {
      res = null; // erreur réseau
    }
    if (res && res.ok) return (await res.json()) as T;
    const transient = !res || res.status === 502 || res.status === 503 || res.status === 504;
    if (transient && attempt < retries) {
      attempt++;
      onRetry?.(attempt);
      await new Promise((r) => setTimeout(r, Math.min(6000, 800 * 2 ** (attempt - 1))));
      continue;
    }
    let message = "Le service est momentanément indisponible. Veuillez réessayer.";
    if (res) {
      try {
        const body = await res.json();
        if (body?.error && typeof body.error === "string") message = body.error;
      } catch {
        /* réponse non JSON */
      }
    }
    throw new ApiError(message, res?.status ?? 0);
  }
}

import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isDatabaseUnavailable } from "./db-retry";
import { logger } from "./logger";
import { firstError } from "./validation";

/**
 * Erreur levée quand le corps d'une requête dépasse la taille autorisée.
 */
export class PayloadTooLargeError extends Error {
  constructor() {
    super("Requête trop volumineuse");
    this.name = "PayloadTooLargeError";
  }
}

/**
 * Lit et parse un corps JSON en bornant sa taille AVANT tout traitement.
 * Protège contre l'épuisement mémoire/CPU : une requête volumineuse est
 * rejetée immédiatement, sans être parsée ni validée (défense en profondeur
 * qui ne dépend pas de la version de la bibliothèque de validation).
 */
export async function readJsonLimited<T = unknown>(req: Request, maxBytes = 64 * 1024): Promise<T> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new PayloadTooLargeError();
  const text = await req.text();
  // Longueur réelle en octets (UTF-8), même si l'en-tête Content-Length est absent ou faux.
  if (Buffer.byteLength(text, "utf8") > maxBytes) throw new PayloadTooLargeError();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SyntaxError("JSON invalide");
  }
}

/**
 * Réponse d'erreur commune pour toutes les routes API :
 * - corps trop volumineux → 413 ;
 * - JSON invalide         → 400 ;
 * - base indisponible     → 503 + Retry-After (le client peut réessayer) ;
 * - validation            → 400 avec un message lisible ;
 * - autre                 → 500 générique (détails uniquement dans les logs serveur).
 * Aucune trace technique, URL ou erreur Prisma n'est renvoyée au navigateur.
 */
export function apiError(error: unknown, context: string) {
  if (error instanceof PayloadTooLargeError) {
    return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: firstError(error) }, { status: 400 });
  }
  if (isDatabaseUnavailable(error)) {
    logger.warn(`[api] ${context} : base indisponible`);
    return NextResponse.json(
      { error: "Initialisation du serveur en cours, veuillez réessayer dans quelques secondes." },
      { status: 503, headers: { "Retry-After": "3" } },
    );
  }
  logger.error(`[api] ${context} : erreur inattendue`, error);
  return NextResponse.json({ error: "Une erreur inattendue est survenue." }, { status: 500 });
}

export const noStore = { "Cache-Control": "no-store" };

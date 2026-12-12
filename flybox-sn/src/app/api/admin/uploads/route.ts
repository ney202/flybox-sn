import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminOrNull } from "@/lib/auth";
import { createUploadSignature, verifyUploadedMedia, isStorageConfigured } from "@/lib/storage";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { noStore, readJsonLimited } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sign"), kind: z.enum(["image", "video"]) }),
  z.object({ action: z.literal("verify"), kind: z.enum(["image", "video"]), publicId: z.string().min(3).max(300) }),
]);

/**
 * Envoi de médias produits (admin uniquement) :
 *  - action "sign"   → paramètres signés pour un envoi direct vers Cloudinary ;
 *  - action "verify" → contrôle serveur du fichier reçu (format, poids réels).
 */
export async function POST(req: Request) {
  const admin = await getAdminOrNull();
  if (!admin) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Stockage des médias non configuré (variables CLOUDINARY_*). Utilisez l'ajout par URL." }, { status: 503 });
  }
  const rl = await checkRateLimit(`upload:${admin.id}`, { limit: 120, windowMs: 10 * 60_000 });
  if (!rl.allowed) return NextResponse.json({ error: "Trop d'envois, patientez quelques minutes." }, { status: 429 });

  const parsed = schema.safeParse(await readJsonLimited(req, 8 * 1024).catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const body = parsed.data;

  if (body.action === "sign") {
    return NextResponse.json(createUploadSignature(body.kind), { headers: noStore });
  }
  try {
    const media = await verifyUploadedMedia(body.kind, body.publicId);
    return NextResponse.json(media, { headers: noStore });
  } catch (error) {
    logger.warn("[upload] vérification refusée", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fichier refusé" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { noStore } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Vérifie la disponibilité de la base (et déclenche son réveil si besoin).
 * Utile pour un outil de supervision ponctuel — NE PAS l'appeler en boucle
 * pour maintenir Neon éveillé (contraire aux limites de l'offre gratuite).
 */
export async function GET() {
  const started = Date.now();
  try {
    await dbRead(() => prisma.$queryRaw`SELECT 1`, { label: "health" });
    return NextResponse.json({ ok: true, db: "up", ms: Date.now() - started }, { headers: noStore });
  } catch {
    return NextResponse.json({ ok: false, db: "unavailable", ms: Date.now() - started }, { status: 503, headers: noStore });
  }
}

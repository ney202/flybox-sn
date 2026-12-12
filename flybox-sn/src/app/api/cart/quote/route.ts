import { NextResponse } from "next/server";
import { apiError, noStore, readJsonLimited } from "@/lib/api";
import { dbRead } from "@/lib/db-retry";
import { computeQuote } from "@/lib/pricing";
import { cartQuoteSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Calcul serveur du panier (lecture seule → réessais automatiques sûrs). */
export async function POST(req: Request) {
  try {
    const body = cartQuoteSchema.parse(await readJsonLimited(req));
    const quote = await dbRead(() => computeQuote(body.items, body.deliveryZoneId), { label: "devis panier" });
    return NextResponse.json(quote, { headers: noStore });
  } catch (error) {
    return apiError(error, "devis panier");
  }
}

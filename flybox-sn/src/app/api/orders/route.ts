import { NextResponse } from "next/server";
import { apiError, noStore, readJsonLimited } from "@/lib/api";
import { createOrder, OrderError } from "@/lib/orders";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { orderSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Création d'une commande. Idempotente grâce à `idempotencyKey` :
 * un double envoi (double clic, réessai réseau) renvoie la même commande.
 */
export async function POST(req: Request) {
  try {
    const input = orderSchema.parse(await readJsonLimited(req));
    const ip = await getClientIp();
    const rl = await checkRateLimit(`order:${ip}`, { limit: 10, windowMs: 10 * 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop de commandes en peu de temps. Veuillez patienter quelques minutes." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }
    const order = await createOrder(input);
    return NextResponse.json(
      { number: order.number, token: order.accessToken, total: order.total, existing: order.existing },
      { status: order.existing ? 200 : 201, headers: noStore },
    );
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    return apiError(error, "création commande");
  }
}

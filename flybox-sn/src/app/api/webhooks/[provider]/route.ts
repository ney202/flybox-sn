import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { providers } from "@/lib/payments/providers";

export const dynamic = "force-dynamic";

/**
 * Point d'entrée des notifications de paiement (intégration API FUTURE).
 * Tant que les accès marchands officiels Wave / Orange Money ne sont pas
 * configurés et que `parseWebhook` n'est pas implémenté, la route répond 501.
 *
 * Traitement prévu, sûr et idempotent :
 *  1. vérification de la signature (HMAC, temps constant) dans parseWebhook ;
 *  2. contrôle du montant et de la devise par rapport à la commande ;
 *  3. enregistrement de providerTxId (UNIQUE) : une notification reçue deux
 *     fois ne peut pas confirmer deux fois le même paiement.
 */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: key } = await params;
  const provider = providers[key];
  if (!provider || !provider.isApiEnabled() || !provider.parseWebhook) {
    return NextResponse.json({ error: "Intégration non activée" }, { status: 501 });
  }
  const raw = await req.text();
  const event = await provider.parseWebhook(raw, req.headers).catch(() => null);
  if (!event) return NextResponse.json({ error: "Signature invalide" }, { status: 401 });

  try {
    const order = await prisma.order.findUnique({ where: { number: event.orderNumber }, include: { payments: true } });
    if (!order) return NextResponse.json({ error: "Commande inconnue" }, { status: 404 });
    if (event.currency !== "XOF" || event.amount !== order.total) {
      logger.warn(`[webhook] montant incohérent pour ${order.number}`);
      return NextResponse.json({ error: "Montant incohérent" }, { status: 400 });
    }
    const payment = order.payments.find((p) => p.method === provider.code) ?? order.payments[0];
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: { providerTxId: event.providerTxId, status: event.status, providerData: event.raw as Prisma.InputJsonValue, verifiedAt: new Date() },
      }),
      prisma.order.updateMany({ where: { id: order.id, paymentStatus: { not: "PAID" } }, data: { paymentStatus: event.status } }),
      prisma.orderStatusHistory.create({ data: { orderId: order.id, kind: "PAYMENT", toValue: event.status, note: `Notification ${key}`, actorName: key } }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Doublon : notification déjà traitée → on répond OK sans retraiter.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ ok: true, duplicate: true });
    logger.error("[webhook] erreur", error);
    return NextResponse.json({ error: "Erreur" }, { status: 500 });
  }
}

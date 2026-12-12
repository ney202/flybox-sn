import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { apiError, noStore } from "@/lib/api";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { detectFileType, LIMITS } from "@/lib/file-signature";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { isStorageConfigured, uploadBuffer } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Le client transmet une référence de transaction et/ou une capture.
 * Effet : le paiement passe à « À vérifier » — JAMAIS à « Payé ».
 * Seul un administrateur peut confirmer la réception des fonds.
 */
export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  try {
    const { number } = await params;
    const ip = await getClientIp();
    const rl = await checkRateLimit(`proof:${ip}`, { limit: 8, windowMs: 15 * 60_000 });
    if (!rl.allowed) return NextResponse.json({ error: "Trop de tentatives, réessayez plus tard." }, { status: 429 });

    const fd = await req.formData();
    const token = String(fd.get("token") ?? "");
    const reference = String(fd.get("reference") ?? "").replace(/[^\w\s.\-#/]/g, "").trim().slice(0, 80);
    const file = fd.get("file");

    const order = await dbRead(
      () => prisma.order.findUnique({ where: { number }, include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } } }),
      { label: "commande (preuve)" },
    );
    const ok = order && token.length === order.accessToken.length && timingSafeEqual(Buffer.from(token), Buffer.from(order.accessToken));
    if (!order || !ok) return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
    if (order.paymentMethod === "CASH_ON_DELIVERY") return NextResponse.json({ error: "Aucune preuve requise pour ce mode." }, { status: 400 });
    if (order.paymentStatus !== "PENDING") return NextResponse.json({ error: "Une preuve a déjà été transmise pour cette commande." }, { status: 409 });
    if (reference.length < 4 && !(file instanceof File && file.size > 0)) {
      return NextResponse.json({ error: "Indiquez la référence de transaction ou joignez une capture." }, { status: 400 });
    }

    let proof: { url: string; storageId: string } | null = null;
    if (file instanceof File && file.size > 0) {
      if (!isStorageConfigured()) return NextResponse.json({ error: "L'envoi de fichiers n'est pas disponible." }, { status: 400 });
      if (file.size > LIMITS.proofBytes) return NextResponse.json({ error: "Fichier trop volumineux (4 Mo max)." }, { status: 400 });
      const buf = Buffer.from(await file.arrayBuffer());
      const type = detectFileType(new Uint8Array(buf.subarray(0, 16)));
      if (!type || type.kind !== "image" || type.mime === "image/avif") {
        return NextResponse.json({ error: "Formats acceptés : JPG, PNG, WEBP." }, { status: 400 });
      }
      proof = await uploadBuffer(buf, type.mime, "payment-proofs");
    }

    const payment = order.payments[0];
    // Mise à jour conditionnelle : n'agit que si le paiement est encore « En attente ».
    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.order.updateMany({ where: { id: order.id, paymentStatus: "PENDING" }, data: { paymentStatus: "TO_VERIFY" } });
      if (r.count === 0) return false;
      if (payment) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "TO_VERIFY", reference: reference || null, proofUrl: proof?.url, proofStorageId: proof?.storageId },
        });
      }
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, kind: "PAYMENT", fromValue: "PENDING", toValue: "TO_VERIFY", note: "Référence/preuve transmise par le client", actorName: "Client" },
      });
      return true;
    });
    if (!updated) return NextResponse.json({ error: "Une preuve a déjà été transmise." }, { status: 409 });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) {
    return apiError(error, "preuve de paiement");
  }
}

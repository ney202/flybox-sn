"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import type { FormState } from "./auth";

const orderStatus = z.enum(["PENDING", "CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]);
const paymentStatus = z.enum(["PENDING", "TO_VERIFY", "PAID", "FAILED", "REFUNDED"]);

/**
 * Changement de statut de commande. Mise à jour CONDITIONNELLE sur l'ancien
 * statut : deux administrateurs (ou un double clic) ne peuvent pas appliquer
 * deux fois la même transition. Le stock est restitué en cas d'annulation.
 */
export async function updateOrderStatus(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("orderId") ?? "");
  const parsed = orderStatus.safeParse(fd.get("status"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  if (!parsed.success) return { error: "Statut invalide." };
  const to = parsed.data;

  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return { error: "Commande introuvable." };
  if (order.status === to) return { error: "La commande a déjà ce statut." };
  if (order.status === "CANCELLED") return { error: "Une commande annulée ne peut plus changer de statut." };

  const settings = await prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true } });
  const ok = await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id, status: order.status }, data: { status: to } });
    if (r.count === 0) return false;
    if (to === "CANCELLED" && settings?.manageStock) {
      for (const it of order.items) {
        if (it.variantId) await tx.productVariant.updateMany({ where: { id: it.variantId, stock: { not: null } }, data: { stock: { increment: it.quantity } } });
        else if (it.productId) await tx.product.updateMany({ where: { id: it.productId, stock: { not: null } }, data: { stock: { increment: it.quantity } } });
      }
    }
    await tx.orderStatusHistory.create({ data: { orderId: id, kind: "ORDER", fromValue: order.status, toValue: to, note, actorId: admin.id, actorName: admin.name } });
    return true;
  });
  if (!ok) return { error: "La commande a été modifiée entre-temps. Rechargez la page." };
  await audit({ userId: admin.id, action: "ORDER_STATUS", entityType: "Order", entityId: id, details: { from: order.status, to } });
  revalidatePath(`/admin/commandes/${id}`);
  return { ok: `Statut : ${ORDER_STATUS_LABELS[to]}.` };
}

/**
 * Vérification MANUELLE d'un paiement par l'administrateur.
 * Protection contre la double confirmation : la mise à jour n'a lieu que si
 * le statut n'a pas changé depuis l'affichage de la page.
 */
export async function updatePaymentStatus(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("orderId") ?? "");
  const expected = paymentStatus.safeParse(fd.get("expected"));
  const parsed = paymentStatus.safeParse(fd.get("paymentStatus"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  if (!parsed.success || !expected.success) return { error: "Statut invalide." };
  const to = parsed.data;

  const order = await prisma.order.findUnique({ where: { id }, include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!order) return { error: "Commande introuvable." };
  if (order.paymentStatus === to) return { error: "Le paiement a déjà ce statut." };

  const ok = await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id, paymentStatus: expected.data }, data: { paymentStatus: to } });
    if (r.count === 0) return false;
    const p = order.payments[0];
    if (p) {
      await tx.payment.update({
        where: { id: p.id },
        data: { status: to, adminNote: note ?? p.adminNote, ...(to === "PAID" ? { verifiedAt: new Date(), verifiedById: admin.id } : {}) },
      });
    }
    await tx.orderStatusHistory.create({ data: { orderId: id, kind: "PAYMENT", fromValue: order.paymentStatus, toValue: to, note, actorId: admin.id, actorName: admin.name } });
    // Paiement confirmé sur une commande en attente → commande confirmée.
    if (to === "PAID" && order.status === "PENDING") {
      const r2 = await tx.order.updateMany({ where: { id, status: "PENDING" }, data: { status: "CONFIRMED" } });
      if (r2.count) await tx.orderStatusHistory.create({ data: { orderId: id, kind: "ORDER", fromValue: "PENDING", toValue: "CONFIRMED", note: "Paiement vérifié", actorId: admin.id, actorName: admin.name } });
    }
    return true;
  });
  if (!ok) return { error: "Le paiement a déjà été traité entre-temps. Rechargez la page." };
  await audit({ userId: admin.id, action: "PAYMENT_STATUS", entityType: "Order", entityId: id, details: { from: order.paymentStatus, to } });
  revalidatePath(`/admin/commandes/${id}`);
  revalidatePath("/admin/paiements");
  return { ok: `Paiement : ${PAYMENT_STATUS_LABELS[to]}.` };
}

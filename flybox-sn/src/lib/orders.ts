import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { dbRead, isTransientDbError, DatabaseUnavailableError, backoffDelay } from "./db-retry";
import { computeQuote } from "./pricing";
import { normalizeSenegalPhone } from "./phone";
import { logger } from "./logger";
import type { OrderInput } from "./validation";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I

/** Numéro public lisible et unique : FBX-261210-7K4Q2M */
export function generateOrderNumber(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  const bytes = randomBytes(6);
  const suffix = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  return `FBX-${d}-${suffix}`;
}

export class OrderError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

type CreatedOrder = { number: string; accessToken: string; total: number; paymentMethod: string };

const pick = (o: { number: string; accessToken: string; total: number; paymentMethod: string }): CreatedOrder => ({
  number: o.number,
  accessToken: o.accessToken,
  total: o.total,
  paymentMethod: o.paymentMethod,
});

async function findByKey(idempotencyKey: string) {
  return dbRead(
    () =>
      prisma.order.findUnique({
        where: { idempotencyKey },
        select: { number: true, accessToken: true, total: true, paymentMethod: true },
      }),
    { label: "vérification idempotence" },
  );
}

/**
 * Création de commande IDEMPOTENTE.
 *
 * 1. Si une commande existe déjà pour cette clé (double clic, réessai réseau),
 *    elle est renvoyée telle quelle : aucun doublon.
 * 2. Les montants sont recalculés côté serveur, la disponibilité vérifiée.
 * 3. Tout est écrit dans UNE transaction (commande, lignes, paiement,
 *    historique, décrément de stock conditionnel).
 * 4. En cas d'erreur réseau temporaire, on ne suppose pas l'échec :
 *    on relit l'état réel via la clé d'idempotence avant de retenter.
 *    La contrainte UNIQUE sur idempotencyKey garantit qu'une 2e écriture
 *    ne peut jamais créer de doublon.
 */
export async function createOrder(input: OrderInput): Promise<CreatedOrder & { existing: boolean }> {
  const existing = await findByKey(input.idempotencyKey);
  if (existing) return { ...pick(existing), existing: true };

  const MAX_ATTEMPTS = 3;
  for (let attempt = 0; ; attempt++) {
    try {
      const created = await createOrderOnce(input);
      return { ...created, existing: false };
    } catch (error) {
      // Clé déjà utilisée (la tentative précédente a en fait réussi) → renvoyer l'existante.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const again = await findByKey(input.idempotencyKey);
        if (again) return { ...pick(again), existing: true };
      }
      if (!isTransientDbError(error)) throw error;

      // Erreur temporaire : vérifier l'état réel AVANT toute nouvelle tentative.
      try {
        const maybe = await findByKey(input.idempotencyKey);
        if (maybe) return { ...pick(maybe), existing: true };
      } catch {
        /* toujours indisponible : on décide ci-dessous */
      }
      if (attempt + 1 >= MAX_ATTEMPTS) {
        logger.error("[order] création impossible : base indisponible", error);
        throw new DatabaseUnavailableError(undefined, { cause: error });
      }
      await new Promise((r) => setTimeout(r, backoffDelay(attempt)));
    }
  }
}

async function createOrderOnce(input: OrderInput): Promise<CreatedOrder> {
  const [quote, method, settings] = await Promise.all([
    computeQuote(input.items, input.deliveryZoneId),
    prisma.paymentMethodConfig.findUnique({ where: { code: input.paymentMethod } }),
    prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true } }),
  ]);

  if (!method?.isEnabled) throw new OrderError("Ce mode de paiement n'est pas disponible.");
  if (!quote.zone || quote.deliveryFee === null) throw new OrderError("Zone de livraison invalide.");
  if (quote.hasIssues) {
    const first = quote.lines.find((l) => !l.available);
    throw new OrderError(`${first?.name ?? "Un article"} : ${first?.issue ?? "indisponible"}. Mettez votre panier à jour.`, 409);
  }
  if (quote.lines.length === 0 || quote.subtotal <= 0) throw new OrderError("Votre panier est vide.");

  const manageStock = settings?.manageStock ?? false;
  const phone = normalizeSenegalPhone(input.customerPhone)!;

  return prisma.$transaction(
    async (tx) => {
      // Décrément conditionnel : échoue si le stock a changé entre-temps.
      if (manageStock) {
        for (const l of quote.lines) {
          // Stock null = quantité non suivie pour cet article : rien à décrémenter.
          const tracked = l.variantId
            ? await tx.productVariant.findUnique({ where: { id: l.variantId }, select: { stock: true } })
            : await tx.product.findUnique({ where: { id: l.productId }, select: { stock: true } });
          if (tracked?.stock === null || tracked?.stock === undefined) continue;
          const r = l.variantId
            ? await tx.productVariant.updateMany({
                where: { id: l.variantId, stock: { gte: l.quantity } },
                data: { stock: { decrement: l.quantity } },
              })
            : await tx.product.updateMany({
                where: { id: l.productId, stock: { gte: l.quantity } },
                data: { stock: { decrement: l.quantity } },
              });
          if (r.count === 0) throw new OrderError(`${l.name} : stock insuffisant.`, 409);
        }
      }

      const order = await tx.order.create({
        data: {
          number: generateOrderNumber(),
          idempotencyKey: input.idempotencyKey,
          accessToken: randomBytes(24).toString("base64url"),
          paymentMethod: input.paymentMethod,
          paymentStatus: "PENDING",
          customerName: input.customerName,
          customerPhone: phone,
          addressLine: input.addressLine,
          city: input.city,
          notes: input.notes,
          deliveryZoneId: quote.zone!.id,
          deliveryLabel: quote.zone!.name,
          deliveryType: quote.zone!.type,
          subtotal: quote.subtotal,
          deliveryFee: quote.deliveryFee!,
          total: quote.total,
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
              productName: l.name,
              variantName: l.variantName,
              imageUrl: l.imageUrl,
              unitPrice: l.unitPrice,
              regularPrice: l.regularPrice,
              quantity: l.quantity,
              lineTotal: l.lineTotal,
            })),
          },
          payments: { create: { method: input.paymentMethod, amount: quote.total, status: "PENDING" } },
          history: {
            create: [
              { kind: "ORDER", toValue: "PENDING", note: "Commande créée par le client" },
              { kind: "PAYMENT", toValue: "PENDING", note: `Mode : ${input.paymentMethod}` },
            ],
          },
        },
        select: { number: true, accessToken: true, total: true, paymentMethod: true },
      });
      return order;
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

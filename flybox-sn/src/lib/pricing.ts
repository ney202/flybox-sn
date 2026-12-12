import "server-only";
import { prisma } from "./db";
import { effectivePrice } from "./format";

/**
 * Calcul AUTORITAIRE des montants côté serveur. Les prix, remises,
 * quantités et frais envoyés par le navigateur ne sont jamais utilisés :
 * seuls les identifiants produit/variante et les quantités sont lus,
 * puis tout est recalculé depuis la base.
 */

export type CartLineInput = { productId: string; variantId?: string | null; quantity: number };

export type PricedLine = {
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  imageUrl: string | null;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  lineTotal: number;
  available: boolean;
  issue: string | null;
  maxQuantity: number | null;
};

export type Quote = {
  lines: PricedLine[];
  subtotal: number;
  deliveryFee: number | null;
  total: number;
  zone: { id: string; name: string; type: "DELIVERY" | "PICKUP"; delay: string | null } | null;
  hasIssues: boolean;
};

/** Fusionne les doublons (même produit + variante). */
export function mergeLines(items: CartLineInput[]): CartLineInput[] {
  const map = new Map<string, CartLineInput>();
  for (const it of items) {
    const key = `${it.productId}:${it.variantId ?? ""}`;
    const prev = map.get(key);
    map.set(key, { ...it, quantity: Math.min(99, (prev?.quantity ?? 0) + it.quantity) });
  }
  return [...map.values()];
}

/** Lecture pure (sans effet de bord) : peut être utilisée avec dbRead(). */
export async function computeQuote(items: CartLineInput[], deliveryZoneId?: string | null): Promise<Quote> {
  const merged = mergeLines(items);
  const ids = [...new Set(merged.map((i) => i.productId))];
  const [products, settings, zone] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: ids } },
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
        variants: { where: { isActive: true } },
      },
    }),
    prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true } }),
    deliveryZoneId ? prisma.deliveryZone.findFirst({ where: { id: deliveryZoneId, isActive: true } }) : null,
  ]);
  const manageStock = settings?.manageStock ?? false;
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: PricedLine[] = merged.map((it) => {
    const p = byId.get(it.productId);
    if (!p || p.status !== "PUBLISHED") {
      return {
        productId: it.productId, variantId: it.variantId ?? null, slug: "", name: "Produit indisponible",
        variantName: null, imageUrl: null, unitPrice: 0, regularPrice: 0, quantity: it.quantity, lineTotal: 0,
        available: false, issue: "Ce produit n'est plus disponible", maxQuantity: 0,
      };
    }
    const variant = it.variantId ? p.variants.find((v) => v.id === it.variantId) : null;
    let issue: string | null = null;
    if (it.variantId && !variant) issue = "Cette variante n'est plus disponible";
    if (!it.variantId && p.variants.length > 0) issue = "Veuillez choisir une variante";

    // Prix : la variante peut définir son propre prix (sans promotion).
    const regularPrice = variant?.price ?? p.price;
    const unitPrice = variant?.price ? variant.price : effectivePrice(p.price, p.salePrice);

    let maxQuantity: number | null = null;
    if (p.availability === "OUT_OF_STOCK") issue = "Rupture de stock";
    if (manageStock) {
      const stock = variant ? variant.stock : p.stock;
      if (stock !== null && stock !== undefined) {
        maxQuantity = stock;
        if (stock <= 0) issue = "Rupture de stock";
        else if (it.quantity > stock) issue = `Stock insuffisant (${stock} disponible${stock > 1 ? "s" : ""})`;
      }
    }
    return {
      productId: p.id,
      variantId: variant?.id ?? null,
      slug: p.slug,
      name: p.name,
      variantName: variant?.name ?? null,
      imageUrl: p.images[0]?.url ?? null,
      unitPrice,
      regularPrice,
      quantity: it.quantity,
      lineTotal: unitPrice * it.quantity,
      available: issue === null,
      issue,
      maxQuantity,
    };
  });

  const subtotal = lines.filter((l) => l.available).reduce((s, l) => s + l.lineTotal, 0);
  let deliveryFee: number | null = null;
  if (zone) {
    deliveryFee = zone.freeFrom !== null && subtotal >= zone.freeFrom ? 0 : zone.fee;
  }
  return {
    lines,
    subtotal,
    deliveryFee,
    total: subtotal + (deliveryFee ?? 0),
    zone: zone ? { id: zone.id, name: zone.name, type: zone.type, delay: zone.delay } : null,
    hasIssues: lines.some((l) => !l.available),
  };
}

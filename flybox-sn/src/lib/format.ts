/** Utilitaires partagés client/serveur (aucun accès base). */

const xof = new Intl.NumberFormat("fr-SN", { maximumFractionDigits: 0 });

/** Formate un montant entier en francs CFA : 25 000 FCFA */
export function formatXOF(amount: number): string {
  return `${xof.format(Math.round(amount)).replace(/ | /g, " ")} FCFA`;
}

/** Prix effectivement appliqué. */
export function effectivePrice(price: number, salePrice?: number | null): number {
  return salePrice && salePrice > 0 && salePrice < price ? salePrice : price;
}

/** Pourcentage de réduction arrondi (ex. 15). 0 si pas de promotion valide. */
export function discountPercent(price: number, salePrice?: number | null): number {
  if (!salePrice || salePrice <= 0 || salePrice >= price) return 0;
  return Math.round(((price - salePrice) / price) * 100);
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "produit";
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Dakar" });
export function formatDate(d: Date | string): string {
  return dateFmt.format(typeof d === "string" ? new Date(d) : d);
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  PREPARING: "En préparation",
  SHIPPED: "Expédiée",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "En attente",
  TO_VERIFY: "À vérifier",
  PAID: "Payé",
  FAILED: "Échoué",
  REFUNDED: "Remboursé",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH_ON_DELIVERY: "Paiement à la livraison",
  WAVE: "Wave",
  ORANGE_MONEY: "Orange Money",
};

export const AVAILABILITY_LABELS: Record<string, string> = {
  IN_STOCK: "En stock",
  OUT_OF_STOCK: "Rupture de stock",
  ON_ORDER: "Sur commande",
};

export const PRODUCT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Brouillon",
  PUBLISHED: "Publié",
  ARCHIVED: "Désactivé",
};

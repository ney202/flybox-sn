import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "./db";
import { dbRead } from "./db-retry";
import { logger } from "./logger";

/**
 * Données « boutique » utilisées dans l'en-tête/pied de page.
 * Mises en cache 5 min (tag "shop") et invalidées à chaque modification
 * dans l'administration. En cas d'indisponibilité de la base, des valeurs
 * par défaut sont renvoyées : les pages sans données produit restent
 * affichables (CGV, contact...) même pendant le réveil de Neon.
 */

export const SHOP_TAG = "shop";
export const CATALOG_TAG = "catalog";

export type ShopInfo = {
  shopName: string;
  tagline: string | null;
  description: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  announcement: string | null;
  manageStock: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  socials: { platform: string; label: string | null; url: string }[];
  categories: { name: string; slug: string }[];
};

export const DEFAULT_SHOP: ShopInfo = {
  shopName: "FLYBOX SN",
  tagline: "Internet, Wi-Fi et technologie au Sénégal",
  description:
    "Flybox SN, votre boutique spécialisée en routeurs 4G/5G, Flybox, solutions Wi-Fi, box TV Android et équipements technologiques.",
  email: null,
  phone: null,
  whatsapp: null,
  address: null,
  openingHours: null,
  announcement: null,
  manageStock: false,
  seoTitle: null,
  seoDescription: null,
  socials: [],
  categories: [],
};

const loadShop = unstable_cache(
  async (): Promise<ShopInfo> => {
    const [s, socials, categories] = await dbRead(
      () =>
        Promise.all([
          prisma.shopSettings.findUnique({ where: { id: "main" } }),
          prisma.socialLink.findMany({ where: { isEnabled: true }, orderBy: { sortOrder: "asc" } }),
          prisma.category.findMany({
            where: { isActive: true, parentId: null },
            orderBy: { sortOrder: "asc" },
            select: { name: true, slug: true },
          }),
        ]),
      { label: "paramètres boutique" },
    );
    return {
      ...DEFAULT_SHOP,
      ...(s
        ? {
            shopName: s.shopName || DEFAULT_SHOP.shopName,
            tagline: s.tagline ?? DEFAULT_SHOP.tagline,
            description: s.description ?? DEFAULT_SHOP.description,
            email: s.email,
            phone: s.phone,
            whatsapp: s.whatsapp,
            address: s.address,
            openingHours: s.openingHours,
            announcement: s.announcement,
            manageStock: s.manageStock,
            seoTitle: s.seoTitle,
            seoDescription: s.seoDescription,
          }
        : {}),
      socials: socials.map((l) => ({ platform: l.platform, label: l.label, url: l.url })),
      categories,
    };
  },
  ["shop-info"],
  { tags: [SHOP_TAG], revalidate: 300 },
);

export async function getShopInfo(): Promise<ShopInfo> {
  try {
    return await loadShop();
  } catch (error) {
    logger.warn("[shop] paramètres indisponibles, valeurs par défaut utilisées", error);
    return DEFAULT_SHOP;
  }
}

/** Paramètres bruts (admin, pages légales). */
export async function getShopSettingsRow() {
  return dbRead(() => prisma.shopSettings.findUnique({ where: { id: "main" } }), { label: "paramètres" });
}

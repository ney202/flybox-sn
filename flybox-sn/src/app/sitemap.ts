import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const base: MetadataRoute.Sitemap = [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/produits`, changeFrequency: "daily", priority: 0.9 },
    { url: `${site}/categories`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${site}/contact`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${site}/conditions-generales-de-vente`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${site}/politique-de-confidentialite`, changeFrequency: "yearly", priority: 0.2 },
  ];
  try {
    const [products, categories] = await dbRead(
      () =>
        Promise.all([
          prisma.product.findMany({ where: { status: "PUBLISHED", category: { isActive: true } }, select: { slug: true, updatedAt: true } }),
          prisma.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
        ]),
      { label: "sitemap" },
    );
    return [
      ...base,
      ...categories.map((c) => ({ url: `${site}/produits?categorie=${c.slug}`, lastModified: c.updatedAt, priority: 0.6 })),
      ...products.map((p) => ({ url: `${site}/produits/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
    ];
  } catch {
    return base;
  }
}

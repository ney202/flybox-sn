import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { dbRead } from "./db-retry";

/** Requêtes publiques du catalogue — uniquement les produits PUBLIÉS. */

export const PAGE_SIZE = 12;

const cardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  salePrice: true,
  availability: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1, select: { url: true, alt: true } },
} satisfies Prisma.ProductSelect;

export type ProductCardData = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type CatalogQuery = {
  q?: string;
  categorie?: string;
  min?: number;
  max?: number;
  promo?: boolean;
  tri?: "nouveautes" | "prix-asc" | "prix-desc";
  page?: number;
};

export async function listProducts(query: CatalogQuery) {
  const page = Math.max(1, query.page ?? 1);
  let categoryIds: string[] | undefined;

  if (query.categorie) {
    const cat = await dbRead(
      () =>
        prisma.category.findFirst({
          where: { slug: query.categorie, isActive: true },
          select: { id: true, children: { where: { isActive: true }, select: { id: true } } },
        }),
      { label: "catégorie" },
    );
    categoryIds = cat ? [cat.id, ...cat.children.map((c) => c.id)] : ["__none__"];
  }

  const where: Prisma.ProductWhereInput = {
    status: "PUBLISHED",
    category: { isActive: true },
    ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { shortDescription: { contains: query.q, mode: "insensitive" } },
            { category: { name: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(query.min || query.max
      ? { effectivePrice: { ...(query.min ? { gte: query.min } : {}), ...(query.max ? { lte: query.max } : {}) } }
      : {}),
    ...(query.promo ? { salePrice: { not: null } } : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.tri === "prix-asc"
      ? [{ effectivePrice: "asc" }, { id: "asc" }]
      : query.tri === "prix-desc"
        ? [{ effectivePrice: "desc" }, { id: "asc" }]
        : [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }];

  const [items, total] = await dbRead(
    () =>
      Promise.all([
        prisma.product.findMany({ where, orderBy, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: cardSelect }),
        prisma.product.count({ where }),
      ]),
    { label: "catalogue" },
  );
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getHomeData() {
  return dbRead(
    async () => {
      const [latest, promos, categories, popularAgg] = await Promise.all([
        prisma.product.findMany({
          where: { status: "PUBLISHED", category: { isActive: true } },
          orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
          take: 8,
          select: cardSelect,
        }),
        prisma.product.findMany({
          where: { status: "PUBLISHED", salePrice: { not: null }, category: { isActive: true } },
          orderBy: { updatedAt: "desc" },
          take: 8,
          select: cardSelect,
        }),
        prisma.category.findMany({
          where: { isActive: true, parentId: null },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true, name: true, slug: true, description: true, imageUrl: true,
            children: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true } },
          },
        }),
        // « Populaires » : calculé UNIQUEMENT à partir des ventes réelles.
        prisma.orderItem.groupBy({
          by: ["productId"],
          where: { productId: { not: null }, order: { status: { not: "CANCELLED" } } },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: "desc" } },
          take: 8,
        }),
      ]);
      const popularIds = popularAgg.map((p) => p.productId!).filter(Boolean);
      const popularRaw = popularIds.length
        ? await prisma.product.findMany({
            where: { id: { in: popularIds }, status: "PUBLISHED", category: { isActive: true } },
            select: cardSelect,
          })
        : [];
      const popular = popularIds.map((id) => popularRaw.find((p) => p.id === id)).filter((p): p is ProductCardData => !!p);
      return { latest, promos, categories, popular };
    },
    { label: "accueil" },
  );
}

export async function getProductBySlug(slug: string) {
  return dbRead(
    () =>
      prisma.product.findFirst({
        where: { slug, status: "PUBLISHED", category: { isActive: true } },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
          videos: { orderBy: { position: "asc" } },
          faqs: { orderBy: { position: "asc" } },
          variants: { where: { isActive: true }, orderBy: { position: "asc" } },
        },
      }),
    { label: "fiche produit" },
  );
}

export async function getSimilarProducts(productId: string, categoryId: string) {
  return dbRead(
    () =>
      prisma.product.findMany({
        where: { status: "PUBLISHED", categoryId, id: { not: productId } },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: cardSelect,
      }),
    { label: "produits similaires" },
  );
}

export async function getAllCategories() {
  return dbRead(
    () =>
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true, name: true, slug: true, description: true, parentId: true,
          _count: { select: { products: { where: { status: "PUBLISHED" } } } },
        },
      }),
    { label: "catégories" },
  );
}

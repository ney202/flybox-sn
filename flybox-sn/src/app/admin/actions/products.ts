"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { effectivePrice, slugify } from "@/lib/format";
import { parseVideoUrl } from "@/lib/video";
import { firstError, productSchema } from "@/lib/validation";
import { isDatabaseUnavailable } from "@/lib/db-retry";
import { logger } from "@/lib/logger";

export type SaveResult = { ok: true; id: string; slug: string } | { ok: false; error: string };

async function uniqueSlug(base: string, excludeId?: string) {
  let slug = base;
  for (let i = 2; i < 200; i++) {
    const clash = await prisma.product.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } });
    if (!clash) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

/**
 * Création / modification complète d'un produit (infos, photos, vidéos,
 * FAQ ≤ 5, variantes) dans UNE transaction. Le payload est revalidé
 * entièrement côté serveur (prix promo < prix normal, 5 FAQ max, URL vidéo
 * autorisées...).
 */
export async function saveProduct(productId: string | null, payload: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  const parsed = productSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const p = parsed.data;

  for (const v of p.videos) {
    const info = parseVideoUrl(v.url);
    if (!info || info.source !== v.source) return { ok: false, error: `URL vidéo non autorisée : ${v.url}` };
  }

  try {
    const category = await prisma.category.findUnique({ where: { id: p.categoryId }, select: { id: true } });
    if (!category) return { ok: false, error: "Catégorie introuvable." };

    const existing = productId ? await prisma.product.findUnique({ where: { id: productId }, select: { id: true, status: true, publishedAt: true } }) : null;
    if (productId && !existing) return { ok: false, error: "Produit introuvable." };

    const slug = await uniqueSlug(slugify(p.slug || p.name), productId ?? undefined);
    const data = {
      name: p.name,
      slug,
      description: p.description,
      shortDescription: p.shortDescription,
      categoryId: p.categoryId,
      price: p.price,
      salePrice: p.salePrice ?? null,
      effectivePrice: effectivePrice(p.price, p.salePrice),
      availability: p.availability,
      stock: p.stock,
      status: p.status,
      publishedAt: p.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : existing?.publishedAt ?? null,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
    };

    const saved = await prisma.$transaction(async (tx) => {
      const product = productId ? await tx.product.update({ where: { id: productId }, data }) : await tx.product.create({ data });
      const id = product.id;

      await tx.productImage.deleteMany({ where: { productId: id } });
      if (p.images.length) {
        await tx.productImage.createMany({
          data: p.images.map((img, i) => ({
            productId: id, url: img.url, storageId: img.storageId, alt: img.alt, mimeType: img.mimeType,
            width: img.width ?? null, height: img.height ?? null, bytes: img.bytes ?? null, position: i, isPrimary: i === p.primaryIndex,
          })),
        });
      }
      await tx.productVideo.deleteMany({ where: { productId: id } });
      if (p.videos.length) {
        await tx.productVideo.createMany({
          data: p.videos.map((v, i) => ({
            productId: id, source: v.source, url: v.url, storageId: v.storageId, posterUrl: v.posterUrl, title: v.title,
            mimeType: v.mimeType, bytes: v.bytes ?? null, position: i,
          })),
        });
      }
      await tx.productFaq.deleteMany({ where: { productId: id } });
      if (p.faqs.length) {
        await tx.productFaq.createMany({ data: p.faqs.map((f, i) => ({ productId: id, question: f.question, answer: f.answer, position: i })) });
      }
      // Variantes : mise à jour en place (préserve les liens avec l'historique des commandes).
      const keepIds = p.variants.map((v) => v.id).filter((x): x is string => !!x);
      await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keepIds } } });
      for (const [i, v] of p.variants.entries()) {
        const vd = { name: v.name, sku: v.sku, price: v.price, stock: v.stock, isActive: v.isActive, position: i };
        if (v.id) await tx.productVariant.updateMany({ where: { id: v.id, productId: id }, data: vd });
        else await tx.productVariant.create({ data: { ...vd, productId: id } });
      }
      return product;
    });

    await audit({
      userId: admin.id,
      action: productId ? "PRODUCT_UPDATED" : "PRODUCT_CREATED",
      entityType: "Product",
      entityId: saved.id,
      details: { name: saved.name, status: saved.status, price: saved.price, salePrice: saved.salePrice },
    });
    revalidatePath("/", "layout");
    return { ok: true, id: saved.id, slug: saved.slug };
  } catch (error) {
    if (isDatabaseUnavailable(error)) return { ok: false, error: "Base momentanément indisponible. Vos données ne sont pas perdues : réessayez dans quelques secondes." };
    logger.error("[admin] enregistrement produit", error);
    return { ok: false, error: "Enregistrement impossible." };
  }
}

export async function deleteProduct(productId: string): Promise<{ ok: boolean; error?: string; archived?: boolean }> {
  const admin = await requireAdmin();
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, name: true, _count: { select: { orderItems: true } } } });
  if (!product) return { ok: false, error: "Produit introuvable." };
  try {
    await prisma.product.delete({ where: { id: productId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) return { ok: false, error: "Suppression impossible." };
    throw error;
  }
  // Les lignes de commande conservent nom et prix (productId passe à null) : historique préservé.
  await audit({ userId: admin.id, action: "PRODUCT_DELETED", entityType: "Product", entityId: productId, details: { name: product.name, linkedOrderItems: product._count.orderItems } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setProductStatus(productId: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
  const admin = await requireAdmin();
  const p = await prisma.product.findUnique({ where: { id: productId }, select: { publishedAt: true } });
  if (!p) return;
  await prisma.product.update({
    where: { id: productId },
    data: { status, publishedAt: status === "PUBLISHED" ? (p.publishedAt ?? new Date()) : p.publishedAt },
  });
  await audit({ userId: admin.id, action: "PRODUCT_STATUS", entityType: "Product", entityId: productId, details: { status } });
  revalidatePath("/", "layout");
}

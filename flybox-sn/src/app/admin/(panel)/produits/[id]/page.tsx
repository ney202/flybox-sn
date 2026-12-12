import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { isStorageConfigured } from "@/lib/storage";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { deleteProduct } from "@/app/admin/actions/products";

export const metadata = { title: "Modifier le produit" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const { id } = await params;
  const { cree } = await searchParams;
  const [product, categories, settings] = await dbRead(
    () => Promise.all([
      prisma.product.findUnique({
        where: { id },
        include: { images: { orderBy: { position: "asc" } }, videos: { orderBy: { position: "asc" } }, faqs: { orderBy: { position: "asc" } }, variants: { orderBy: { position: "asc" } } },
      }),
      prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, parentId: true } }),
      prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true } }),
    ]),
    { label: "édition produit" },
  );
  if (!product) notFound();

  const initial: ProductFormValues = {
    name: product.name, slug: product.slug, description: product.description, shortDescription: product.shortDescription ?? "",
    categoryId: product.categoryId, price: String(product.price), salePrice: product.salePrice ? String(product.salePrice) : "",
    availability: product.availability, stock: product.stock === null ? "" : String(product.stock), status: product.status,
    metaTitle: product.metaTitle ?? "", metaDescription: product.metaDescription ?? "",
    images: product.images.map((i) => ({ url: i.url, storageId: i.storageId, alt: i.alt, mimeType: i.mimeType, width: i.width, height: i.height, bytes: i.bytes })),
    primaryIndex: Math.max(0, product.images.findIndex((i) => i.isPrimary)),
    videos: product.videos.map((v) => ({ source: v.source, url: v.url, storageId: v.storageId, posterUrl: v.posterUrl, title: v.title, mimeType: v.mimeType, bytes: v.bytes })),
    faqs: product.faqs.map((f) => ({ key: f.id, question: f.question, answer: f.answer })),
    variants: product.variants.map((v) => ({ id: v.id, key: v.id, name: v.name, sku: v.sku ?? "", price: v.price ? String(v.price) : "", stock: v.stock === null ? "" : String(v.stock), isActive: v.isActive })),
  };

  return (
    <>
      <Link href="/admin/produits" className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-slate2 hover:text-night"><ArrowLeft className="h-4 w-4" /> Produits</Link>
      <PageHeader
        title={product.name}
        description={cree ? "Produit créé avec succès." : undefined}
        action={
          <div className="flex gap-2">
            {product.status === "PUBLISHED" && <Link href={`/produits/${product.slug}`} target="_blank" className="btn-outline btn-sm"><ExternalLink className="h-4 w-4" /> Voir sur le site</Link>}
            <DeleteButton
              action={deleteProduct.bind(null, product.id)}
              confirmText={`Supprimer définitivement « ${product.name} » ? Les commandes passées conservent leur historique.`}
              redirectTo="/admin/produits"
              label="Supprimer"
            />
          </div>
        }
      />
      <ProductForm productId={product.id} initial={initial} categories={categories} manageStock={settings?.manageStock ?? false} storageReady={isStorageConfigured()} />
    </>
  );
}

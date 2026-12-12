import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { isStorageConfigured } from "@/lib/storage";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";

export const metadata = { title: "Ajouter un produit" };

export default async function NewProduct() {
  const [categories, settings] = await dbRead(
    () => Promise.all([
      prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, parentId: true } }),
      prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true } }),
    ]),
    { label: "nouveau produit" },
  );
  const initial: ProductFormValues = {
    name: "", slug: "", description: "", shortDescription: "", categoryId: "", price: "", salePrice: "",
    availability: "IN_STOCK", stock: "", status: "DRAFT", metaTitle: "", metaDescription: "",
    images: [], primaryIndex: 0, videos: [], faqs: [], variants: [],
  };
  return (
    <>
      <Link href="/admin/produits" className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-slate2 hover:text-night"><ArrowLeft className="h-4 w-4" /> Produits</Link>
      <PageHeader title="Ajouter un produit" />
      <ProductForm productId={null} initial={initial} categories={categories} manageStock={settings?.manageStock ?? false} storageReady={isStorageConfigured()} />
    </>
  );
}

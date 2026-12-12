import Link from "next/link";
import { Plus, Package } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatXOF, PRODUCT_STATUS_LABELS, AVAILABILITY_LABELS, discountPercent } from "@/lib/format";
import { PageHeader, Pill } from "@/components/admin/ui";

export const metadata = { title: "Produits" };

export default async function AdminProducts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 80);
  const statut = ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(sp.statut ?? "") ? (sp.statut as "DRAFT") : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ProductWhereInput = {
    ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    ...(statut ? { status: statut } : {}),
    ...(sp.stock === "rupture" ? { OR: [{ availability: "OUT_OF_STOCK" }, { stock: 0 }] } : {}),
    ...(sp.categorie ? { categoryId: sp.categorie } : {}),
  };
  const [products, total] = await dbRead(
    () =>
      Promise.all([
        prisma.product.findMany({
          where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 25, take: 25,
          include: { category: { select: { name: true } }, images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 }, _count: { select: { faqs: true, videos: true } } },
        }),
        prisma.product.count({ where }),
      ]),
    { label: "admin produits" },
  );
  const pages = Math.max(1, Math.ceil(total / 25));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(statut ? { statut } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title="Produits" description={`${total} produit(s)`} action={<Link href="/admin/produits/nouveau" className="btn-primary"><Plus className="h-4 w-4" /> Ajouter un produit</Link>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Rechercher par nom…" className="input max-w-xs" />
        <select name="statut" defaultValue={statut ?? ""} className="input max-w-[200px]">
          <option value="">Tous les statuts</option>
          <option value="PUBLISHED">Publiés</option>
          <option value="DRAFT">Brouillons</option>
          <option value="ARCHIVED">Désactivés</option>
        </select>
        <button className="btn-dark">Filtrer</button>
      </form>
      {products.length === 0 ? (
        <div className="card flex flex-col items-center p-12 text-center">
          <Package className="h-10 w-10 text-slate2" />
          <p className="mt-3 font-bold">Aucun produit</p>
          <Link href="/admin/produits/nouveau" className="btn-primary mt-5"><Plus className="h-4 w-4" /> Ajouter un produit</Link>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-mist-200 text-left text-xs uppercase tracking-wide text-slate2">
              <tr><th className="px-4 py-3">Produit</th><th className="px-3 py-3">Catégorie</th><th className="px-3 py-3">Prix</th><th className="px-3 py-3">Disponibilité</th><th className="px-3 py-3">Statut</th></tr>
            </thead>
            <tbody className="divide-y divide-mist-200">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3 font-bold hover:text-brand">
                      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-mist">
                        {p.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].url} alt="" className="h-full w-full object-contain p-1" />)}
                      </span>
                      <span><span className="line-clamp-1">{p.name}</span>
                        <span className="block text-xs font-normal text-slate2">{p._count.faqs} FAQ · {p._count.videos} vidéo(s)</span></span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-slate2">{p.category.name}</td>
                  <td className="px-3 py-3">
                    {p.salePrice ? (<><span className="font-bold text-brand">{formatXOF(p.salePrice)}</span> <span className="text-xs text-slate2 line-through">{formatXOF(p.price)}</span> <Pill tone="orange">-{discountPercent(p.price, p.salePrice)}%</Pill></>)
                      : <span className="font-bold">{formatXOF(p.price)}</span>}
                  </td>
                  <td className="px-3 py-3">{AVAILABILITY_LABELS[p.availability]}{p.stock !== null && <span className="text-xs text-slate2"> · {p.stock}</span>}</td>
                  <td className="px-3 py-3"><Pill tone={p.status === "PUBLISHED" ? "green" : p.status === "DRAFT" ? "orange" : "gray"}>{PRODUCT_STATUS_LABELS[p.status]}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex justify-center gap-2 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="btn-outline btn-sm">Précédent</Link>}
          <span className="px-3 py-2 text-slate2">Page {page}/{pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="btn-outline btn-sm">Suivant</Link>}
        </div>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PackageSearch, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductCard";
import { CatalogFilters } from "@/components/catalog/CatalogFilters";
import { EmptyState } from "@/components/ui/EmptyState";
import { getAllCategories, listProducts, type CatalogQuery } from "@/lib/catalog";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const int = (v: string | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
};

function parse(sp: Record<string, string | string[] | undefined>): CatalogQuery {
  const tri = one(sp.tri);
  return {
    q: one(sp.q)?.slice(0, 80).trim() || undefined,
    categorie: one(sp.categorie)?.slice(0, 90) || undefined,
    min: int(one(sp.min)),
    max: int(one(sp.max)),
    promo: one(sp.promo) === "1",
    tri: tri === "prix-asc" || tri === "prix-desc" ? tri : "nouveautes",
    page: int(one(sp.page)) ?? 1,
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = parse(await searchParams);
  const filtered = q.q || q.min || q.max || q.promo || (q.page ?? 1) > 1;
  return {
    title: q.promo ? "Promotions" : q.q ? `Recherche « ${q.q} »` : "Catalogue",
    description: "Catalogue FLYBOX SN : Flybox, routeurs 4G/5G, répéteurs Wi-Fi, box TV Android et accessoires technologiques.",
    alternates: { canonical: q.categorie ? `/produits?categorie=${q.categorie}` : "/produits" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CatalogPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = parse(sp);
  const [{ items, total, page, pageCount }, categories] = await Promise.all([listProducts(query), getAllCategories()]);
  const current = categories.find((c) => c.slug === query.categorie);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const val = one(v);
      if (val && k !== "page") params.set(k, val);
    }
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/produits${s ? `?${s}` : ""}`;
  };

  return (
    <div className="container-x py-8 sm:py-10">
      <nav className="text-xs font-semibold text-slate2" aria-label="Fil d'Ariane">
        <Link href="/" className="hover:text-night">Accueil</Link> <span className="mx-1.5">/</span>
        <span className="text-night">{current ? current.name : "Catalogue"}</span>
      </nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {query.promo ? "Promotions" : current ? current.name : query.q ? `Résultats pour « ${query.q} »` : "Catalogue"}
          </h1>
          {current?.description && <p className="mt-2 max-w-2xl text-sm text-slate2">{current.description}</p>}
        </div>
        <p className="text-sm font-semibold text-slate2">
          {total} produit{total > 1 ? "s" : ""}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <CatalogFilters
          categories={categories.map((c) => ({ slug: c.slug, name: c.name, parentId: c.parentId, id: c.id, count: c._count.products }))}
          initial={{
            q: query.q ?? "",
            categorie: query.categorie ?? "",
            min: query.min ? String(query.min) : "",
            max: query.max ? String(query.max) : "",
            promo: !!query.promo,
            tri: query.tri ?? "nouveautes",
          }}
        />
        <div>
          {items.length > 0 ? (
            <>
              <ProductGrid products={items} priorityFirst />
              {pageCount > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                  {page > 1 ? (
                    <Link href={pageHref(page - 1)} className="btn-outline btn-sm" rel="prev"><ChevronLeft className="h-4 w-4" /> Précédent</Link>
                  ) : <span />}
                  <span className="px-3 text-sm font-semibold text-slate2">Page {page} / {pageCount}</span>
                  {page < pageCount && (
                    <Link href={pageHref(page + 1)} className="btn-outline btn-sm" rel="next">Suivant <ChevronRight className="h-4 w-4" /></Link>
                  )}
                </nav>
              )}
            </>
          ) : (
            <EmptyState
              icon={PackageSearch}
              title={total === 0 && !query.q && !query.categorie && !query.promo ? "Aucun produit en ligne pour le moment" : "Aucun produit ne correspond à votre recherche"}
              text="Modifiez vos filtres ou parcourez l'ensemble du catalogue."
              action={{ href: "/produits", label: "Réinitialiser les filtres" }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

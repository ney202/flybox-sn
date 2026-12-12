import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FolderOpen } from "lucide-react";
import { iconForCategory } from "@/components/home/CategoryIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { getAllCategories } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Catégories",
  description: "Toutes les catégories FLYBOX SN : Flybox et routeurs Wi-Fi, accessoires Wi-Fi, box TV Android, équipements technologiques.",
  alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
  const all = await getAllCategories();
  const parents = all.filter((c) => !c.parentId);
  return (
    <div className="container-x py-10">
      <p className="eyebrow">Nos univers</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Toutes les catégories</h1>
      {parents.length === 0 ? (
        <div className="mt-8"><EmptyState icon={FolderOpen} title="Aucune catégorie disponible" /></div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {parents.map((p) => {
            const Icon = iconForCategory(p.slug);
            const children = all.filter((c) => c.parentId === p.id);
            return (
              <section key={p.id} className="card p-6">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-night text-white"><Icon className="h-6 w-6" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-extrabold">
                      <Link href={`/produits?categorie=${p.slug}`} className="hover:text-brand">{p.name}</Link>
                    </h2>
                    {p.description && <p className="mt-1 text-sm leading-6 text-slate2">{p.description}</p>}
                  </div>
                </div>
                {children.length > 0 && (
                  <ul className="mt-5 grid gap-1.5 sm:grid-cols-2">
                    {children.map((c) => (
                      <li key={c.id}>
                        <Link href={`/produits?categorie=${c.slug}`} className="flex items-center justify-between rounded-lg bg-mist px-3 py-2.5 text-sm font-semibold text-night hover:bg-brand-50 hover:text-brand-700">
                          {c.name} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

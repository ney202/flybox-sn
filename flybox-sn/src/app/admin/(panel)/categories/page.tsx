import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ActionForm, Field, Toggle } from "@/components/admin/ActionForm";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { saveCategory, deleteCategory } from "@/app/admin/actions/shop";

export const metadata = { title: "Catégories" };

type Cat = { id: string; name: string; slug: string; description: string | null; imageUrl: string | null; parentId: string | null; isActive: boolean; sortOrder: number; _count: { products: number } };

function CategoryFields({ c, parents }: { c?: Cat; parents: Cat[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Nom" name="name" defaultValue={c?.name} required maxLength={100} />
      <div>
        <label className="label">Catégorie parente</label>
        <select name="parentId" defaultValue={c?.parentId ?? ""} className="input">
          <option value="">— Aucune (catégorie principale) —</option>
          {parents.filter((p) => p.id !== c?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <Field label="Adresse (slug)" name="slug" defaultValue={c?.slug} hint="Généré automatiquement si vide" maxLength={90} />
      <Field label="Ordre d'affichage" name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} />
      <div className="sm:col-span-2"><Field label="Description" name="description" defaultValue={c?.description} textarea maxLength={500} rows={2} /></div>
      <Toggle name="isActive" label="Catégorie active (visible sur le site)" defaultChecked={c?.isActive ?? true} />
    </div>
  );
}

export default async function CategoriesAdmin() {
  const all = await dbRead(
    () => prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } }),
    { label: "admin catégories" },
  );
  const parents = all.filter((c) => !c.parentId);
  const ordered = parents.flatMap((p) => [p, ...all.filter((c) => c.parentId === p.id)]);
  const orphans = all.filter((c) => c.parentId && !parents.some((p) => p.id === c.parentId));

  return (
    <>
      <PageHeader title="Catégories" description="Ajoutez, modifiez, désactivez ou supprimez les catégories de la boutique." />
      <Panel title="Nouvelle catégorie" className="mb-6">
        <ActionForm action={saveCategory} submitLabel="Créer la catégorie" resetOnSuccess>
          <CategoryFields parents={parents} />
        </ActionForm>
      </Panel>
      <div className="space-y-3">
        {[...ordered, ...orphans].map((c) => (
          <details key={c.id} className={`card group ${c.parentId ? "ml-4 sm:ml-8" : ""}`}>
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
              <span className="font-bold">{c.name}</span>
              {!c.isActive && <Pill tone="gray">Désactivée</Pill>}
              <span className="text-xs text-slate2">{c._count.products} produit(s) · /{c.slug}</span>
              <span className="ml-auto text-xs font-bold text-brand group-open:hidden">Modifier</span>
            </summary>
            <div className="border-t border-mist-200 p-4">
              <ActionForm action={saveCategory}>
                <CategoryFields c={c} parents={parents} />
              </ActionForm>
              <div className="mt-4 flex justify-end">
                <DeleteButton action={deleteCategory.bind(null, c.id)} confirmText={`Supprimer la catégorie « ${c.name} » ?`} />
              </div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}

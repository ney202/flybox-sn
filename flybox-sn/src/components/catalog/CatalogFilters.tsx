"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";

type Cat = { id: string; slug: string; name: string; parentId: string | null; count: number };
type State = { q: string; categorie: string; min: string; max: string; promo: boolean; tri: string };

export function CatalogFilters({ categories, initial }: { categories: Cat[]; initial: State }) {
  const router = useRouter();
  const [s, setS] = useState<State>(initial);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const apply = (next: State) => {
    const p = new URLSearchParams();
    if (next.q.trim()) p.set("q", next.q.trim());
    if (next.categorie) p.set("categorie", next.categorie);
    if (next.min) p.set("min", next.min);
    if (next.max) p.set("max", next.max);
    if (next.promo) p.set("promo", "1");
    if (next.tri && next.tri !== "nouveautes") p.set("tri", next.tri);
    start(() => router.push(`/produits${p.toString() ? `?${p}` : ""}`));
    setOpen(false);
  };
  const update = (patch: Partial<State>, immediate = false) => {
    const next = { ...s, ...patch };
    setS(next);
    if (immediate) apply(next);
  };

  const parents = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  const panel = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(s);
      }}
      className="space-y-6"
    >
      <div>
        <label htmlFor="f-tri" className="label">Trier par</label>
        <select id="f-tri" className="input" value={s.tri} onChange={(e) => update({ tri: e.target.value }, true)}>
          <option value="nouveautes">Nouveautés</option>
          <option value="prix-asc">Prix croissant</option>
          <option value="prix-desc">Prix décroissant</option>
        </select>
      </div>

      <div>
        <p className="label">Catégorie</p>
        <ul className="space-y-0.5 text-sm">
          <li>
            <button type="button" onClick={() => update({ categorie: "" }, true)}
              className={`w-full rounded-lg px-3 py-2 text-left font-semibold ${!s.categorie ? "bg-night text-white" : "text-night hover:bg-mist"}`}>
              Toutes les catégories
            </button>
          </li>
          {parents.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => update({ categorie: p.slug }, true)}
                className={`w-full rounded-lg px-3 py-2 text-left font-bold ${s.categorie === p.slug ? "bg-night text-white" : "text-night hover:bg-mist"}`}>
                {p.name}
              </button>
              <ul className="ml-3 border-l border-mist-200 pl-2">
                {childrenOf(p.id).map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => update({ categorie: c.slug }, true)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-[13px] ${s.categorie === c.slug ? "bg-brand-50 font-bold text-brand-700" : "text-night/80 hover:bg-mist"}`}>
                      <span>{c.name}</span>
                      {c.count > 0 && <span className="text-xs text-slate2">{c.count}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>

      <fieldset>
        <legend className="label">Prix (FCFA)</legend>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Prix minimum" inputMode="numeric" className="input" placeholder="Min" value={s.min}
            onChange={(e) => update({ min: e.target.value.replace(/\D/g, "") })} />
          <input aria-label="Prix maximum" inputMode="numeric" className="input" placeholder="Max" value={s.max}
            onChange={(e) => update({ max: e.target.value.replace(/\D/g, "") })} />
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-mist-200 px-4 py-3 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-[#FF7900]" checked={s.promo} onChange={(e) => update({ promo: e.target.checked }, true)} />
        Uniquement les promotions
      </label>

      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={pending}>{pending ? "…" : "Appliquer"}</button>
        <button type="button" className="btn-outline" onClick={() => apply({ q: "", categorie: "", min: "", max: "", promo: false, tri: "nouveautes" })}>
          Effacer
        </button>
      </div>
    </form>
  );

  return (
    <aside>
      <button type="button" onClick={() => setOpen(true)} className="btn-outline w-full lg:hidden">
        <SlidersHorizontal className="h-4 w-4" /> Filtrer et trier
      </button>
      <div className="hidden lg:sticky lg:top-28 lg:block">{panel}</div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filtres">
          <button className="absolute inset-0 bg-night/50" aria-label="Fermer" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-lift animate-fade-in">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-extrabold">Filtres</p>
              <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-mist" aria-label="Fermer"><X className="h-5 w-5" /></button>
            </div>
            {panel}
          </div>
        </div>
      )}
    </aside>
  );
}

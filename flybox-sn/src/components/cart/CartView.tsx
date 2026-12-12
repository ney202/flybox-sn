"use client";

import Link from "next/link";
import { AlertTriangle, Minus, Plus, RefreshCw, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "./CartProvider";
import { useQuote } from "./useQuote";
import { ProductImageClient } from "@/components/product/ProductImageClient";
import { formatXOF } from "@/lib/format";

export function CartView() {
  const { items, ready, setQuantity, remove } = useCart();
  const { quote, loading, waking, error, retry } = useQuote(items, ready);

  if (!ready) return <div className="mt-8 h-40 animate-pulse rounded-2xl bg-mist" />;

  if (items.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-mist-300 bg-mist/60 px-6 py-16 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-deep shadow-card"><ShoppingBag className="h-7 w-7" /></span>
        <h2 className="mt-5 text-lg font-extrabold">Votre panier est vide</h2>
        <p className="mt-2 text-sm text-slate2">Découvrez nos routeurs, Flybox et équipements Wi-Fi.</p>
        <Link href="/produits" className="btn-dark mt-6">Voir le catalogue</Link>
      </div>
    );
  }

  const lineFor = (pid: string, vid: string | null) => quote?.lines.find((l) => l.productId === pid && l.variantId === vid);

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
      <ul className="space-y-3">
        {items.map((it) => {
          const line = lineFor(it.productId, it.variantId);
          const unit = line?.unitPrice ?? it.unitPrice;
          return (
            <li key={`${it.productId}:${it.variantId}`} className="card flex gap-4 p-3 sm:p-4">
              <Link href={`/produits/${it.slug}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-mist sm:h-28 sm:w-28">
                <ProductImageClient src={line?.imageUrl ?? it.imageUrl} alt={it.name} sizes="112px" className="p-2" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/produits/${it.slug}`} className="line-clamp-2 font-bold text-night hover:text-brand">{line?.name ?? it.name}</Link>
                    {it.variantName && <p className="text-xs font-semibold text-slate2">{it.variantName}</p>}
                    <p className="mt-1 text-sm text-slate2">{formatXOF(unit)} / unité</p>
                  </div>
                  <button type="button" onClick={() => remove(it.productId, it.variantId)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate2 hover:bg-red-50 hover:text-red-600" aria-label={`Retirer ${it.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {line && !line.available && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-red-600"><AlertTriangle className="h-3.5 w-3.5" /> {line.issue}</p>
                )}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex h-9 items-center rounded-lg border border-mist-300">
                    <button type="button" className="grid h-full w-9 place-items-center hover:bg-mist disabled:opacity-40" disabled={it.quantity <= 1}
                      onClick={() => setQuantity(it.productId, it.variantId, it.quantity - 1)} aria-label="Diminuer"><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-9 text-center text-sm font-bold" aria-live="polite">{it.quantity}</span>
                    <button type="button" className="grid h-full w-9 place-items-center hover:bg-mist disabled:opacity-40"
                      disabled={it.quantity >= Math.min(99, line?.maxQuantity ?? 99)}
                      onClick={() => setQuantity(it.productId, it.variantId, it.quantity + 1)} aria-label="Augmenter"><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <p className="font-extrabold text-night">{formatXOF(unit * it.quantity)}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="card h-fit p-6 lg:sticky lg:top-28">
        <h2 className="text-lg font-extrabold">Récapitulatif</h2>
        {error ? (
          <div className="mt-4 rounded-xl bg-mist p-4 text-sm">
            <p className="text-night">{error}</p>
            <button onClick={retry} className="btn-outline btn-sm mt-3"><RefreshCw className="h-3.5 w-3.5" /> Réessayer</button>
          </div>
        ) : (
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-slate2">Sous-total</dt>
              <dd className="font-bold">{quote && !loading ? formatXOF(quote.subtotal) : <span className="inline-block h-4 w-20 animate-pulse rounded bg-mist" />}</dd></div>
            <div className="flex justify-between"><dt className="text-slate2">Livraison</dt><dd className="text-right text-slate2">Calculée à l&apos;étape suivante</dd></div>
          </dl>
        )}
        {waking && <p className="mt-3 text-xs font-semibold text-slate2">Initialisation du serveur, veuillez patienter...</p>}
        <Link
          href="/commande"
          aria-disabled={!quote || quote.hasIssues || loading}
          className={`btn-primary mt-6 w-full py-3.5 text-[15px] ${!quote || quote.hasIssues || loading ? "pointer-events-none opacity-50" : ""}`}
        >
          Passer la commande
        </Link>
        {quote?.hasIssues && <p className="mt-3 text-xs font-semibold text-red-600">Retirez ou ajustez les articles indisponibles pour continuer.</p>}
        <Link href="/produits" className="mt-4 block text-center text-sm font-bold text-deep hover:text-brand">Continuer mes achats</Link>
      </aside>
    </div>
  );
}

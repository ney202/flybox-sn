"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { formatXOF } from "@/lib/format";

type P = { id: string; name: string; slug: string; imageUrl: string | null; price: number; available: boolean; maxQuantity: number };
type V = { id: string; name: string; price: number; available: boolean; maxQuantity: number };

export function AddToCart({ product, variants }: { product: P; variants: V[] }) {
  const { add } = useCart();
  const [variantId, setVariantId] = useState<string | null>(variants.find((v) => v.available)?.id ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const available = variants.length ? !!variant?.available && product.available : product.available;
  const max = Math.max(1, Math.min(99, variant ? variant.maxQuantity : product.maxQuantity));
  const unit = variant?.price ?? product.price;

  const onAdd = () => {
    add(
      { productId: product.id, variantId: variant?.id ?? null, name: product.name, variantName: variant?.name ?? null, slug: product.slug, imageUrl: product.imageUrl, unitPrice: unit },
      qty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  return (
    <div className="space-y-5">
      {variants.length > 0 && (
        <fieldset>
          <legend className="label">Variante</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={!v.available}
                onClick={() => { setVariantId(v.id); setQty(1); }}
                aria-pressed={v.id === variantId}
                className={`rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through ${v.id === variantId ? "border-brand bg-brand-50 text-brand-700" : "border-mist-300 text-night hover:border-night"}`}
              >
                {v.name}
                {v.price !== product.price && <span className="ml-1.5 font-semibold text-slate2">· {formatXOF(v.price)}</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-12 items-center rounded-xl border border-mist-300" role="group" aria-label="Quantité">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-full w-11 place-items-center text-night hover:bg-mist disabled:opacity-40" disabled={qty <= 1} aria-label="Diminuer la quantité">
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="number"
            min={1}
            max={max}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
            className="h-full w-12 border-x border-mist-300 text-center text-sm font-bold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
            aria-label="Quantité"
          />
          <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} className="grid h-full w-11 place-items-center text-night hover:bg-mist disabled:opacity-40" disabled={qty >= max} aria-label="Augmenter la quantité">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <button type="button" onClick={onAdd} disabled={!available} className="btn-primary h-12 flex-1 text-[15px] sm:flex-none sm:px-8">
          {added ? <Check className="h-5 w-5" /> : <ShoppingBag className="h-5 w-5" />}
          {!available ? "Indisponible" : added ? "Ajouté au panier" : "Ajouter au panier"}
        </button>
      </div>
      {added && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 animate-fade-in" role="status">
          Produit ajouté à votre panier.
          <Link href="/panier" className="font-extrabold text-emerald-900 underline underline-offset-2">Commander maintenant</Link>
        </div>
      )}
    </div>
  );
}

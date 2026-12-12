"use client";

import { useEffect, useState } from "react";
import { fetchJson } from "@/lib/client-fetch";
import type { CartItem } from "./CartProvider";

export type QuoteLine = {
  productId: string; variantId: string | null; slug: string; name: string; variantName: string | null;
  imageUrl: string | null; unitPrice: number; regularPrice: number; quantity: number; lineTotal: number;
  available: boolean; issue: string | null; maxQuantity: number | null;
};
export type QuoteResult = {
  lines: QuoteLine[]; subtotal: number; deliveryFee: number | null; total: number;
  zone: { id: string; name: string; type: string; delay: string | null } | null; hasIssues: boolean;
};

/** Devis calculé par le serveur (prix, disponibilités, frais de livraison). */
export function useQuote(items: CartItem[], ready: boolean, deliveryZoneId?: string | null) {
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(items.map((i) => [i.productId, i.variantId, i.quantity])) + (deliveryZoneId ?? "");

  useEffect(() => {
    if (!ready) return;
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    const t = setTimeout(() => setWaking(true), 2500);
    fetchJson<QuoteResult>("/api/cart/quote", {
      method: "POST",
      body: JSON.stringify({
        items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
        deliveryZoneId: deliveryZoneId || null,
      }),
      signal: ctrl.signal,
      retries: 3,
    })
      .then((q) => setQuote(q))
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e.message);
      })
      .finally(() => {
        clearTimeout(t);
        if (!ctrl.signal.aborted) {
          setLoading(false);
          setWaking(false);
        }
      });
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, nonce]);

  return { quote, loading, waking, error, retry: () => setNonce((n) => n + 1) };
}

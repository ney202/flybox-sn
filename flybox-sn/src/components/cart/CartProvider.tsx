"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Panier conservé dans le navigateur (aucun compte requis).
 * Les prix stockés ici servent UNIQUEMENT à l'affichage immédiat : le serveur
 * recalcule tous les montants (/api/cart/quote et /api/orders).
 */
export type CartItem = {
  productId: string;
  variantId: string | null;
  quantity: number;
  name: string;
  variantName: string | null;
  slug: string;
  imageUrl: string | null;
  unitPrice: number;
};

type CartCtx = {
  items: CartItem[];
  count: number;
  ready: boolean;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  remove: (productId: string, variantId: string | null) => void;
  clear: () => void;
  lastAdded: number;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "flybox-cart-v1";
const same = (a: { productId: string; variantId: string | null }, pid: string, vid: string | null) =>
  a.productId === pid && (a.variantId ?? null) === (vid ?? null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [lastAdded, setLastAdded] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.filter((i) => i && typeof i.productId === "string"));
      }
    } catch {
      /* stockage indisponible : panier en mémoire */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items, ready]);

  const add = useCallback<CartCtx["add"]>((item, quantity = 1) => {
    setItems((prev) => {
      const found = prev.find((i) => same(i, item.productId, item.variantId));
      if (found) {
        return prev.map((i) =>
          same(i, item.productId, item.variantId) ? { ...i, ...item, quantity: Math.min(99, i.quantity + quantity) } : i,
        );
      }
      return [...prev, { ...item, quantity: Math.min(99, quantity) }];
    });
    setLastAdded(Date.now());
  }, []);

  const setQuantity = useCallback<CartCtx["setQuantity"]>((pid, vid, q) => {
    setItems((prev) => prev.map((i) => (same(i, pid, vid) ? { ...i, quantity: Math.max(1, Math.min(99, q)) } : i)));
  }, []);

  const remove = useCallback<CartCtx["remove"]>((pid, vid) => {
    setItems((prev) => prev.filter((i) => !same(i, pid, vid)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, count: items.reduce((s, i) => s + i.quantity, 0), ready, add, setQuantity, remove, clear, lastAdded }),
    [items, ready, add, setQuantity, remove, clear, lastAdded],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart doit être utilisé dans <CartProvider>");
  return ctx;
}

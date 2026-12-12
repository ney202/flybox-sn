"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";

export function CartButton() {
  const { count, ready, lastAdded } = useCart();
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!lastAdded) return;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 600);
    return () => clearTimeout(t);
  }, [lastAdded]);

  return (
    <Link
      href="/panier"
      className="relative inline-flex h-11 items-center gap-2 rounded-xl bg-night px-3.5 text-sm font-bold text-white transition hover:bg-deep"
      aria-label={`Panier, ${count} article${count > 1 ? "s" : ""}`}
    >
      <ShoppingBag className="h-5 w-5" aria-hidden />
      <span className="hidden sm:inline">Panier</span>
      {ready && count > 0 && (
        <span
          className={`absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-extrabold text-white ring-2 ring-white transition ${pulse ? "scale-125" : "scale-100"}`}
        >
          {count}
        </span>
      )}
    </Link>
  );
}

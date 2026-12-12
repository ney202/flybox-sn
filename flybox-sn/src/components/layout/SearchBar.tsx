"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function SearchBar({ id = "site-search" }: { id?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        router.push(term ? `/produits?q=${encodeURIComponent(term)}` : "/produits");
      }}
      className="relative"
    >
      <label htmlFor={id} className="sr-only">Rechercher un produit</label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate2" aria-hidden />
      <input
        id={id}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Rechercher un routeur, une Flybox, une box TV…"
        className="h-11 w-full rounded-xl border border-mist-300 bg-mist pl-10 pr-4 text-sm text-night placeholder:text-slate2 transition focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15"
        maxLength={80}
      />
    </form>
  );
}

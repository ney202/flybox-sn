"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, ChevronRight } from "lucide-react";

export function MobileMenu({ categories }: { categories: { name: string; slug: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const links = [
    { href: "/", label: "Accueil" },
    { href: "/produits", label: "Catalogue" },
    { href: "/categories", label: "Toutes les catégories" },
    { href: "/produits?promo=1", label: "Promotions" },
    { href: "/panier", label: "Mon panier" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid h-11 w-11 place-items-center rounded-xl text-night hover:bg-mist"
        aria-label="Ouvrir le menu"
        aria-expanded={open}
      >
        <Menu className="h-6 w-6" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-night/50 animate-fade-in" aria-label="Fermer le menu" onClick={() => setOpen(false)} />
          <nav className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white shadow-lift animate-fade-in">
            <div className="flex items-center justify-between border-b border-mist-200 px-5 py-4">
              <span className="text-sm font-extrabold uppercase tracking-wider text-night">Menu</span>
              <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-mist" aria-label="Fermer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="p-3">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-bold text-night hover:bg-mist">
                    {l.label} <ChevronRight className="h-4 w-4 text-slate2" />
                  </Link>
                </li>
              ))}
            </ul>
            {categories.length > 0 && (
              <div className="border-t border-mist-200 p-3">
                <p className="px-3 pb-2 pt-1 text-xs font-bold uppercase tracking-wider text-slate2">Catégories</p>
                <ul>
                  {categories.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/produits?categorie=${c.slug}`} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-night/85 hover:bg-mist">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}

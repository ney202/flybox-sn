"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, X, ChevronRight } from "lucide-react";

export function MobileMenu({ categories }: { categories: { name: string; slug: string }[] }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  // Le portail n'existe qu'une fois monté côté client (évite les soucis SSR).
  useEffect(() => setMounted(true), []);

  // Fermer le menu à chaque changement de page.
  useEffect(() => setOpen(false), [pathname]);

  // Verrouiller le défilement de la page arrière pendant que le menu est ouvert.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Fermeture avec la touche Échap.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const links = [
    { href: "/", label: "Accueil" },
    { href: "/produits", label: "Catalogue" },
    { href: "/categories", label: "Toutes les catégories" },
    { href: "/produits?promo=1", label: "Promotions" },
    { href: "/panier", label: "Mon panier" },
    { href: "/contact", label: "Contact" },
  ];

  const close = () => setOpen(false);

  // Le menu est rendu dans <body> via un portail : il échappe ainsi au
  // `backdrop-filter` du header qui, sinon, le piège et le tronque en hauteur.
  const overlay =
    mounted && open
      ? createPortal(
        <div
          className="fixed inset-x-0 top-0 z-[60]"
          style={{ height: "100dvh" }}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          {/* Fond semi-transparent : ferme le menu au clic extérieur. */}
          <button
            className="absolute inset-0 bg-night/50 animate-fade-in"
            aria-label="Fermer le menu"
            onClick={close}
          />

          {/* Panneau : colonne flex = en-tête figé + zone défilable. */}
          <nav className="absolute inset-y-0 left-0 flex h-full w-[86%] max-w-sm flex-col bg-white shadow-lift animate-fade-in">
            <div className="flex shrink-0 items-center justify-between border-b border-mist-200 px-5 py-4">
              <span className="text-sm font-extrabold uppercase tracking-wider text-night">
                Menu
              </span>
              <button
                onClick={close}
                className="grid h-10 w-10 place-items-center rounded-xl hover:bg-mist"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* SEULE zone défilable : prend toute la hauteur restante. */}
            <div
              className="flex-1 overflow-y-auto overscroll-contain"
              style={{
                WebkitOverflowScrolling: "touch",
                paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
              }}
            >
              <ul className="p-3">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={close}
                      className="flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-bold text-night hover:bg-mist"
                    >
                      {l.label} <ChevronRight className="h-4 w-4 text-slate2" />
                    </Link>
                  </li>
                ))}
              </ul>

              {categories.length > 0 && (
                <div className="border-t border-mist-200 p-3">
                  <p className="px-3 pb-2 pt-1 text-xs font-bold uppercase tracking-wider text-slate2">
                    Catégories
                  </p>
                  <ul>
                    {categories.map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={`/produits?categorie=${c.slug}`}
                          onClick={close}
                          className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-night/85 hover:bg-mist"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </nav>
        </div>,
        document.body
      )
      : null;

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
      {overlay}
    </div>
  );
}

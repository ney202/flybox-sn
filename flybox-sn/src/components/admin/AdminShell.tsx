"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Package, FolderTree, ShoppingCart, CreditCard, Truck, Wallet, Store, Settings, ShieldCheck, LogOut, Menu, X, ExternalLink,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { logoutAction } from "@/app/admin/actions/auth";

const NAV = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: "/admin/categories", label: "Catégories", icon: FolderTree },
  { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart },
  { href: "/admin/paiements", label: "Paiements", icon: CreditCard },
  { href: "/admin/livraison", label: "Livraison", icon: Truck },
  { href: "/admin/modes-de-paiement", label: "Paramètres de paiement", icon: Wallet },
  { href: "/admin/boutique", label: "Coordonnées boutique", icon: Store },
  { href: "/admin/parametres", label: "Paramètres généraux", icon: Settings },
  { href: "/admin/securite", label: "Sécurité du compte", icon: ShieldCheck },
];

export function AdminShell({ user, children }: { user: { name: string; email: string }; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(href + "/"));

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="px-5 py-5"><Link href="/admin"><Logo tone="light" /></Link></div>
      <ul className="flex-1 space-y-0.5 px-3">
        {NAV.map((n) => (
          <li key={n.href}>
            <Link href={n.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active(n.href, n.exact) ? "bg-brand text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
              <n.icon className="h-[18px] w-[18px]" /> {n.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="border-t border-white/10 p-3">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white">
          <ExternalLink className="h-[18px] w-[18px]" /> Voir le site
        </Link>
        <div className="mt-2 px-3 py-2">
          <p className="truncate text-sm font-bold text-white">{user.name}</p>
          <p className="truncate text-xs text-white/50">{user.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white">
            <LogOut className="h-[18px] w-[18px]" /> Déconnexion
          </button>
        </form>
      </div>
    </nav>
  );

  return (
    <div className="lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 overflow-y-auto bg-night lg:block">{nav}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-mist-200 bg-white px-4 lg:hidden">
        <button onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-mist" aria-label="Menu"><Menu className="h-5 w-5" /></button>
        <Logo />
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-night/60" onClick={() => setOpen(false)} aria-label="Fermer" />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-night">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 grid h-9 w-9 place-items-center rounded-lg text-white hover:bg-white/10" aria-label="Fermer"><X className="h-5 w-5" /></button>
            {nav}
          </aside>
        </div>
      )}
      <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { getShopInfo } from "@/lib/shop";
import { CartButton } from "./CartButton";
import { MobileMenu } from "./MobileMenu";
import { SearchBar } from "./SearchBar";

export async function Header() {
  const shop = await getShopInfo();
  return (
    <header className="sticky top-0 z-40">
      {shop.announcement && (
        <div className="bg-night text-center text-xs font-semibold text-white/90">
          <p className="container-x py-2">{shop.announcement}</p>
        </div>
      )}
      <div className="border-b border-mist-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="container-x flex h-16 items-center gap-3 lg:h-[72px] lg:gap-8">
          <MobileMenu categories={shop.categories} />
          <Link href="/" aria-label={`${shop.shopName} — accueil`} className="shrink-0">
            <Logo name={shop.shopName} />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigation principale">
            <Link href="/produits" className="btn-ghost btn-sm text-sm">Catalogue</Link>
            <Link href="/categories" className="btn-ghost btn-sm text-sm">Catégories</Link>
            <Link href="/produits?promo=1" className="btn-ghost btn-sm text-sm">Promotions</Link>
            <Link href="/contact" className="btn-ghost btn-sm text-sm">Contact</Link>
          </nav>
          <div className="ml-auto hidden max-w-md flex-1 md:block">
            <Suspense fallback={<div className="h-11 rounded-xl bg-mist" />}><SearchBar /></Suspense>
          </div>
          <div className="ml-auto md:ml-0">
            <CartButton />
          </div>
        </div>
        <div className="container-x pb-3 md:hidden">
          <Suspense fallback={<div className="h-11 rounded-xl bg-mist" />}><SearchBar id="site-search-mobile" /></Suspense>
        </div>
      </div>
    </header>
  );
}

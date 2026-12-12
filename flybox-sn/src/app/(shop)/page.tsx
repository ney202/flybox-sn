import Link from "next/link";
import { ArrowRight, BadgePercent, PackageSearch, ShieldCheck, Truck, Wallet, MessageCircle, ClipboardCheck } from "lucide-react";
import { HeroArt } from "@/components/home/HeroArt";
import { iconForCategory } from "@/components/home/CategoryIcon";
import { ProductGrid } from "@/components/product/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getHomeData } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { getShopInfo } from "@/lib/shop";
import { whatsappLink } from "@/lib/phone";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ latest, promos, categories, popular }, shop, [methods, zonesCount]] = await Promise.all([
    getHomeData(),
    getShopInfo(),
    dbRead(
      () =>
        Promise.all([
          prisma.paymentMethodConfig.findMany({ where: { isEnabled: true }, orderBy: { sortOrder: "asc" }, select: { label: true } }),
          prisma.deliveryZone.count({ where: { isActive: true } }),
        ]),
      { label: "services accueil" },
    ),
  ]);

  // Avantages : uniquement des informations réelles et vérifiables.
  const advantages = [
    zonesCount > 0 && { icon: Truck, title: "Livraison au Sénégal", text: "Zones, frais et délais affichés avant la validation de votre commande." },
    methods.length > 0 && { icon: Wallet, title: "Paiement simple", text: methods.map((m) => m.label).join(", ") + "." },
    { icon: ClipboardCheck, title: "Commande sans compte", text: "Commandez en quelques étapes, avec un numéro de suivi unique." },
    shop.whatsapp && { icon: MessageCircle, title: "Conseil personnalisé", text: "Une question sur un équipement ? Écrivez-nous sur WhatsApp." },
    { icon: ShieldCheck, title: "Prix transparents", text: "Prix en FCFA, promotions clairement indiquées, aucun frais caché." },
  ].filter(Boolean) as { icon: typeof Truck; title: string; text: string }[];

  const wa = shop.whatsapp ? whatsappLink(shop.whatsapp, "Bonjour Flybox SN, j'ai besoin d'un conseil.") : null;

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-night text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,121,0,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_left,#172B46,transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="container-x relative grid items-center gap-10 py-14 md:grid-cols-[1.1fr_1fr] md:py-20 lg:py-24">
          <div className="animate-fade-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-brand">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" /> Internet · Wi-Fi · Technologie
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.6rem]">
              Restez connecté, <span className="text-brand">partout</span> au Sénégal.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
              Flybox, routeurs 4G et 5G, solutions Wi-Fi, box TV Android et équipements technologiques&nbsp;: choisissez
              l&apos;équipement adapté à votre maison ou à votre entreprise.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/produits" className="btn-primary px-6 py-3.5 text-[15px]">
                Voir le catalogue <ArrowRight className="h-4 w-4" />
              </Link>
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn border border-white/20 px-6 py-3.5 text-[15px] text-white hover:bg-white/10">
                  <MessageCircle className="h-4 w-4" /> Demander conseil
                </a>
              ) : (
                <Link href="/categories" className="btn border border-white/20 px-6 py-3.5 text-[15px] text-white hover:bg-white/10">
                  Parcourir les catégories
                </Link>
              )}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md md:max-w-none">
            <HeroArt className="h-auto w-full drop-shadow-2xl" />
          </div>
        </div>
      </section>

      {/* CATÉGORIES */}
      {categories.length > 0 && (
        <section className="container-x py-14 sm:py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Nos univers</p>
              <h2 className="section-title mt-2">Catégories principales</h2>
            </div>
            <Link href="/categories" className="hidden text-sm font-bold text-deep hover:text-brand sm:inline-flex sm:items-center sm:gap-1">
              Toutes les catégories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => {
              const Icon = iconForCategory(c.slug);
              return (
                <Link
                  key={c.id}
                  href={`/produits?categorie=${c.slug}`}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-mist-200 bg-white p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-night text-white transition group-hover:bg-brand">
                    <Icon className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <h3 className="mt-5 text-lg font-extrabold">{c.name}</h3>
                  {c.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate2">{c.description}</p>}
                  {c.children.length > 0 && (
                    <p className="mt-4 text-xs font-semibold text-deep/70">{c.children.slice(0, 3).map((s) => s.name).join(" · ")}</p>
                  )}
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-brand">
                    Explorer <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* NOUVEAUTÉS */}
      <section className="bg-mist py-14 sm:py-16">
        <div className="container-x">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Nouveautés</p>
              <h2 className="section-title mt-2">Derniers produits ajoutés</h2>
            </div>
            {latest.length > 0 && (
              <Link href="/produits?tri=nouveautes" className="inline-flex items-center gap-1 text-sm font-bold text-deep hover:text-brand">
                Tout voir <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <div className="mt-8">
            {latest.length > 0 ? (
              <ProductGrid products={latest} priorityFirst />
            ) : (
              <EmptyState
                icon={PackageSearch}
                title="Le catalogue arrive très bientôt"
                text="Nos équipements sont en cours de mise en ligne. Revenez dans quelques instants ou contactez-nous pour toute demande."
                action={{ href: "/contact", label: "Nous contacter" }}
              />
            )}
          </div>
        </div>
      </section>

      {/* POPULAIRES — seulement si des ventes réelles existent */}
      {popular.length > 0 && (
        <section className="container-x py-14 sm:py-16">
          <p className="eyebrow">Les plus demandés</p>
          <h2 className="section-title mt-2">Produits populaires</h2>
          <div className="mt-8"><ProductGrid products={popular} /></div>
        </section>
      )}

      {/* PROMOTIONS */}
      <section className="container-x py-14 sm:py-16">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Bons plans</p>
            <h2 className="section-title mt-2">Promotions en cours</h2>
          </div>
          {promos.length > 0 && (
            <Link href="/produits?promo=1" className="inline-flex items-center gap-1 text-sm font-bold text-deep hover:text-brand">
              Toutes les promos <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        <div className="mt-8">
          {promos.length > 0 ? (
            <ProductGrid products={promos} />
          ) : (
            <div className="flex flex-col items-start gap-4 rounded-2xl bg-gradient-to-r from-deep to-night p-8 text-white sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand"><BadgePercent className="h-6 w-6" /></span>
                <div>
                  <p className="text-lg font-extrabold text-white">Aucune promotion pour le moment</p>
                  <p className="text-sm text-white/65">Les prochaines offres apparaîtront ici dès leur publication.</p>
                </div>
              </div>
              <Link href="/produits" className="btn bg-white text-night hover:bg-mist">Voir tous les produits</Link>
            </div>
          )}
        </div>
      </section>

      {/* AVANTAGES */}
      <section className="border-t border-mist-200 bg-white">
        <div className="container-x py-14">
          <h2 className="sr-only">Nos services</h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {advantages.slice(0, 4).map((a) => (
              <li key={a.title} className="flex gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                  <a.icon className="h-6 w-6" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="font-extrabold text-night">{a.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate2">{a.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

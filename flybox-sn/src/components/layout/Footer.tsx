import Link from "next/link";
import { Phone, Mail, MapPin, Clock, MessageCircle } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { SocialIcon } from "@/components/brand/SocialIcon";
import { getShopInfo } from "@/lib/shop";
import { formatSenegalPhone, telLink, whatsappLink } from "@/lib/phone";

export async function Footer() {
  const shop = await getShopInfo();
  const tel = shop.phone ? telLink(shop.phone) : null;
  const wa = shop.whatsapp ? whatsappLink(shop.whatsapp) : null;
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 bg-night text-white">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo tone="light" name={shop.shopName} />
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">{shop.description}</p>
          {shop.socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Réseaux sociaux">
              {shop.socials.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-brand"
                    aria-label={s.label || s.platform}
                    title={s.label || s.platform}
                  >
                    <SocialIcon platform={s.platform} className="h-[18px] w-[18px]" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">Boutique</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-white/70">
            <li><Link className="hover:text-brand" href="/produits">Catalogue</Link></li>
            <li><Link className="hover:text-brand" href="/produits?promo=1">Promotions</Link></li>
            <li><Link className="hover:text-brand" href="/produits?tri=nouveautes">Nouveautés</Link></li>
            <li><Link className="hover:text-brand" href="/panier">Mon panier</Link></li>
            <li><Link className="hover:text-brand" href="/contact">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">Catégories</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-white/70">
            {shop.categories.slice(0, 6).map((c) => (
              <li key={c.slug}><Link className="hover:text-brand" href={`/produits?categorie=${c.slug}`}>{c.name}</Link></li>
            ))}
            <li><Link className="hover:text-brand" href="/categories">Toutes les catégories</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">Nous contacter</h2>
          <ul className="mt-4 space-y-3 text-sm text-white/75">
            {tel && (
              <li className="flex items-start gap-3"><Phone className="mt-0.5 h-4 w-4 text-brand" aria-hidden />
                <a href={tel} className="hover:text-brand">{formatSenegalPhone(shop.phone!)}</a></li>
            )}
            {wa && (
              <li className="flex items-start gap-3"><MessageCircle className="mt-0.5 h-4 w-4 text-brand" aria-hidden />
                <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-brand">WhatsApp</a></li>
            )}
            {shop.email && (
              <li className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 text-brand" aria-hidden />
                <a href={`mailto:${shop.email}`} className="break-all hover:text-brand">{shop.email}</a></li>
            )}
            {shop.address && (
              <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-4 w-4 text-brand" aria-hidden />{shop.address}</li>
            )}
            {shop.openingHours && (
              <li className="flex items-start gap-3"><Clock className="mt-0.5 h-4 w-4 text-brand" aria-hidden />{shop.openingHours}</li>
            )}
            {!tel && !wa && !shop.email && !shop.address && (
              <li className="text-white/55">Coordonnées bientôt disponibles.</li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {shop.shopName}. Tous droits réservés.</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li><Link href="/conditions-generales-de-vente" className="hover:text-white">Conditions générales de vente</Link></li>
            <li><Link href="/politique-de-confidentialite" className="hover:text-white">Politique de confidentialité</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import { Phone, MessageCircle, Mail, MapPin, Clock } from "lucide-react";
import { SocialIcon } from "@/components/brand/SocialIcon";
import { getShopInfo } from "@/lib/shop";
import { formatSenegalPhone, telLink, whatsappLink } from "@/lib/phone";

export const metadata: Metadata = { title: "Contact", description: "Contactez FLYBOX SN par téléphone, WhatsApp ou e-mail.", alternates: { canonical: "/contact" } };

export default async function ContactPage() {
  const shop = await getShopInfo();
  const tel = shop.phone ? telLink(shop.phone) : null;
  const wa = shop.whatsapp ? whatsappLink(shop.whatsapp, "Bonjour Flybox SN,") : null;
  const cards = [
    tel && { icon: Phone, title: "Téléphone", value: formatSenegalPhone(shop.phone!), href: tel, cta: "Appeler" },
    wa && { icon: MessageCircle, title: "WhatsApp", value: "Écrivez-nous directement", href: wa, cta: "Ouvrir WhatsApp", external: true },
    shop.email && { icon: Mail, title: "E-mail", value: shop.email, href: `mailto:${shop.email}`, cta: "Envoyer un e-mail" },
  ].filter(Boolean) as { icon: typeof Phone; title: string; value: string; href: string; cta: string; external?: boolean }[];

  return (
    <div className="container-x max-w-5xl py-12">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Parlons de votre connexion</h1>
      <p className="mt-3 max-w-2xl text-slate2">Besoin d&apos;un conseil pour choisir un routeur, une Flybox ou une box TV ? Notre équipe vous répond.</p>
      {cards.length > 0 ? (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <a key={c.title} href={c.href} target={c.external ? "_blank" : undefined} rel={c.external ? "noopener noreferrer" : undefined}
              className="card group p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-night text-white group-hover:bg-brand"><c.icon className="h-6 w-6" /></span>
              <p className="mt-5 text-sm font-semibold text-slate2">{c.title}</p>
              <p className="mt-1 break-all text-lg font-extrabold">{c.value}</p>
              <p className="mt-4 text-sm font-bold text-brand">{c.cta} →</p>
            </a>
          ))}
        </div>
      ) : (
        <p className="mt-10 rounded-2xl bg-mist p-6 text-sm text-slate2">Nos coordonnées seront publiées très prochainement.</p>
      )}
      {(shop.address || shop.openingHours) && (
        <div className="card mt-6 grid gap-4 p-6 sm:grid-cols-2">
          {shop.address && <p className="flex gap-3 text-sm"><MapPin className="h-5 w-5 text-brand" />{shop.address}</p>}
          {shop.openingHours && <p className="flex gap-3 text-sm"><Clock className="h-5 w-5 text-brand" />{shop.openingHours}</p>}
        </div>
      )}
      {shop.socials.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-extrabold">Suivez-nous</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {shop.socials.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-outline">
                  <SocialIcon platform={s.platform} className="h-4 w-4" /> {s.label || s.platform.charAt(0) + s.platform.slice(1).toLowerCase()}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

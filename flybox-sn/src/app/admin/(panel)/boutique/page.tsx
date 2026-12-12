import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatSenegalPhone } from "@/lib/phone";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ActionForm, Field, Toggle } from "@/components/admin/ActionForm";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { saveShopContact, saveSocialLink, deleteSocialLink } from "@/app/admin/actions/shop";

export const metadata = { title: "Coordonnées de la boutique" };

const PLATFORMS = [["TIKTOK", "TikTok"], ["INSTAGRAM", "Instagram"], ["FACEBOOK", "Facebook"], ["YOUTUBE", "YouTube"], ["X", "X"], ["LINKEDIN", "LinkedIn"], ["OTHER", "Autre lien"]];

type L = { id: string; platform: string; label: string | null; url: string; isEnabled: boolean };
function SocialFields({ l }: { l?: L }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {l && <input type="hidden" name="id" value={l.id} />}
      <div>
        <label className="label">Plateforme</label>
        <select name="platform" defaultValue={l?.platform ?? "TIKTOK"} className="input">
          {PLATFORMS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
      </div>
      <Field label="Libellé (facultatif)" name="label" defaultValue={l?.label} maxLength={60} />
      <div className="sm:col-span-2"><Field label="URL complète" name="url" defaultValue={l?.url} required placeholder="https://www.tiktok.com/@flyboxsn" /></div>
      <Toggle name="isEnabled" label="Afficher sur le site" defaultChecked={l?.isEnabled ?? true} />
    </div>
  );
}

export default async function ShopAdmin() {
  const [s, links] = await dbRead(
    () => Promise.all([prisma.shopSettings.findUnique({ where: { id: "main" } }), prisma.socialLink.findMany({ orderBy: { sortOrder: "asc" } })]),
    { label: "admin boutique" },
  );
  return (
    <>
      <PageHeader title="Coordonnées de la boutique" description="Informations affichées dans le pied de page et sur la page Contact. Tous les champs sont facultatifs : un champ vide n'est pas affiché." />
      <Panel title="Informations et contact" className="mb-6">
        <ActionForm action={saveShopContact}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom de la boutique" name="shopName" defaultValue={s?.shopName ?? "FLYBOX SN"} required maxLength={60} />
            <Field label="Slogan" name="tagline" defaultValue={s?.tagline} maxLength={120} />
            <div className="sm:col-span-2"><Field label="Courte description (pied de page)" name="description" defaultValue={s?.description} textarea rows={2} maxLength={600} /></div>
            <Field label="Téléphone" name="phone" defaultValue={s?.phone ? formatSenegalPhone(s.phone) : ""} placeholder="77 123 45 67" hint="Lien d'appel direct sur mobile" />
            <Field label="Numéro WhatsApp" name="whatsapp" defaultValue={s?.whatsapp} placeholder="77 123 45 67 ou +221…" hint="Lien wa.me généré automatiquement" />
            <Field label="E-mail" name="email" type="email" defaultValue={s?.email} />
            <Field label="Horaires" name="openingHours" defaultValue={s?.openingHours} placeholder="Lun–Sam, 9 h – 19 h" maxLength={200} />
            <div className="sm:col-span-2"><Field label="Adresse" name="address" defaultValue={s?.address} maxLength={300} /></div>
          </div>
        </ActionForm>
      </Panel>

      <Panel title="Réseaux sociaux et liens utiles">
        <div className="space-y-3">
          {links.map((l) => (
            <details key={l.id} className="group rounded-xl border border-mist-200">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-3 text-sm">
                <span className="font-bold">{PLATFORMS.find(([v]) => v === l.platform)?.[1]}</span>
                <span className="truncate text-slate2">{l.url}</span>
                {!l.isEnabled && <Pill tone="gray">Masqué</Pill>}
                <span className="ml-auto text-xs font-bold text-brand group-open:hidden">Modifier</span>
              </summary>
              <div className="border-t border-mist-200 p-3">
                <ActionForm action={saveSocialLink}><SocialFields l={l} /></ActionForm>
                <div className="mt-3 flex justify-end"><DeleteButton action={deleteSocialLink.bind(null, l.id)} confirmText="Supprimer ce lien ?" /></div>
              </div>
            </details>
          ))}
        </div>
        <div className="mt-5 rounded-xl bg-mist p-4">
          <p className="mb-3 text-sm font-extrabold">Ajouter un lien</p>
          <ActionForm action={saveSocialLink} submitLabel="Ajouter" resetOnSuccess><SocialFields /></ActionForm>
        </div>
      </Panel>
    </>
  );
}

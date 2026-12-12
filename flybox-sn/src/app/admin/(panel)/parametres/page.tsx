import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm, Field, Toggle } from "@/components/admin/ActionForm";
import { saveGeneralSettings } from "@/app/admin/actions/shop";

export const metadata = { title: "Paramètres généraux" };

export default async function GeneralSettings() {
  const s = await dbRead(() => prisma.shopSettings.findUnique({ where: { id: "main" } }), { label: "paramètres" });
  return (
    <>
      <PageHeader title="Paramètres généraux" />
      <Panel title="Boutique" className="mb-6">
        <ActionForm action={saveGeneralSettings}>
          <div className="space-y-4">
            <Toggle name="manageStock" label="Activer la gestion des stocks (quantités décrémentées à chaque commande)" defaultChecked={s?.manageStock} />
            <Field label="Bandeau d'annonce (haut du site)" name="announcement" defaultValue={s?.announcement} maxLength={200} hint="Laisser vide pour masquer" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Titre SEO de l'accueil" name="seoTitle" defaultValue={s?.seoTitle} maxLength={70} />
              <Field label="Description SEO" name="seoDescription" defaultValue={s?.seoDescription} maxLength={170} />
            </div>
            <Field label="Conditions générales de vente" name="cgvContent" defaultValue={s?.cgvContent} textarea rows={8} maxLength={30000} hint="Paragraphes séparés par une ligne vide. « ## » en début de ligne pour un titre." />
            <Field label="Politique de confidentialité" name="privacyContent" defaultValue={s?.privacyContent} textarea rows={8} maxLength={30000} />
          </div>
        </ActionForm>
      </Panel>
      <Panel title="Sécurité du compte">
        <p className="text-sm text-slate2">
          La gestion de votre mot de passe, de vos identifiants, de la double authentification (2FA)
          et de vos sessions se trouve dans l&apos;espace dédié.
        </p>
        <Link href="/admin/securite" className="btn-dark mt-4"><ShieldCheck className="h-4 w-4" /> Ouvrir la sécurité du compte</Link>
      </Panel>
    </>
  );
}

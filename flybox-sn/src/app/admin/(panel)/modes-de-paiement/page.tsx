import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatSenegalPhone } from "@/lib/phone";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ActionForm, Field, Toggle } from "@/components/admin/ActionForm";
import { savePaymentConfig } from "@/app/admin/actions/shop";

export const metadata = { title: "Paramètres de paiement" };

export default async function PaymentSettings() {
  const configs = await dbRead(() => prisma.paymentMethodConfig.findMany({ orderBy: { sortOrder: "asc" } }), { label: "config paiements" });
  return (
    <>
      <PageHeader title="Modes de paiement" description="Choisissez librement les méthodes proposées aux clients. Les méthodes désactivées n'apparaissent pas lors de la commande." />
      <div className="mb-6 rounded-2xl bg-sky-50 p-4 text-sm text-sky-900">
        <strong>Mode actuel : paiement manuel.</strong> Pour Wave et Orange Money, le site affiche votre numéro, le bénéficiaire, le montant exact et vos instructions.
        Il ne s&apos;agit pas d&apos;une intégration automatique : vous vérifiez la réception du transfert puis confirmez le paiement dans « Paiements ».
        L&apos;architecture est prête pour brancher les API officielles une fois vos accès marchands obtenus.
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {configs.map((c) => (
          <Panel key={c.code} title={c.label} action={<Pill tone={c.isEnabled ? "green" : "gray"}>{c.isEnabled ? "Activé" : "Désactivé"}</Pill>}>
            <ActionForm action={savePaymentConfig}>
              <input type="hidden" name="code" value={c.code} />
              <div className="space-y-3">
                <Toggle name="isEnabled" label="Proposer ce mode aux clients" defaultChecked={c.isEnabled} />
                <Field label="Libellé affiché" name="label" defaultValue={c.label} required maxLength={80} />
                {c.code !== "CASH_ON_DELIVERY" && (
                  <>
                    <Field label={`Numéro ${c.label}`} name="phoneNumber" defaultValue={c.phoneNumber ? formatSenegalPhone(c.phoneNumber) : ""} placeholder="77 123 45 67" hint="Obligatoire pour activer" />
                    <Field label="Nom du bénéficiaire" name="beneficiaryName" defaultValue={c.beneficiaryName} maxLength={120} />
                    <Toggle name="allowProof" label="Autoriser l'envoi d'une référence / capture" defaultChecked={c.allowProof} />
                  </>
                )}
                {c.code === "CASH_ON_DELIVERY" && <input type="hidden" name="allowProof" value="false" />}
                <Field label="Instructions pour le client" name="instructions" defaultValue={c.instructions} textarea rows={4} maxLength={1500} />
              </div>
            </ActionForm>
          </Panel>
        ))}
      </div>
    </>
  );
}

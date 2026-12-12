import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatXOF } from "@/lib/format";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ActionForm, Field, Toggle } from "@/components/admin/ActionForm";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { saveDeliveryZone, deleteDeliveryZone } from "@/app/admin/actions/shop";

export const metadata = { title: "Livraison" };

const REGIONS = ["Dakar", "Thiès", "Diourbel", "Fatick", "Kaolack", "Kaffrine", "Kolda", "Louga", "Matam", "Saint-Louis", "Sédhiou", "Tambacounda", "Kédougou", "Ziguinchor"];

type Z = { id: string; name: string; region: string | null; type: "DELIVERY" | "PICKUP"; fee: number; freeFrom: number | null; delay: string | null; description: string | null; isActive: boolean; sortOrder: number };

function ZoneFields({ z }: { z?: Z }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {z && <input type="hidden" name="id" value={z.id} />}
      <Field label="Nom de la zone" name="name" defaultValue={z?.name} required placeholder="Ex. Dakar Plateau, Banlieue, Retrait boutique…" maxLength={100} />
      <div>
        <label className="label">Région</label>
        <select name="region" defaultValue={z?.region ?? ""} className="input">
          <option value="">— Aucune / plusieurs —</option>
          {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Type</label>
        <select name="type" defaultValue={z?.type ?? "DELIVERY"} className="input">
          <option value="DELIVERY">Livraison à domicile</option>
          <option value="PICKUP">Retrait sur place</option>
        </select>
      </div>
      <Field label="Frais (FCFA)" name="fee" type="number" defaultValue={z?.fee ?? ""} required hint="0 = gratuit" />
      <Field label="Gratuit à partir de (FCFA)" name="freeFrom" type="number" defaultValue={z?.freeFrom ?? ""} hint="Facultatif" />
      <Field label="Délai indicatif" name="delay" defaultValue={z?.delay} placeholder="Ex. 24 à 48 h" maxLength={80} />
      <div className="sm:col-span-2"><Field label="Précisions" name="description" defaultValue={z?.description} maxLength={400} /></div>
      <Field label="Ordre" name="sortOrder" type="number" defaultValue={z?.sortOrder ?? 0} />
      <div className="flex items-end pb-3"><Toggle name="isActive" label="Zone active" defaultChecked={z?.isActive ?? true} /></div>
    </div>
  );
}

export default async function DeliveryAdmin() {
  const zones = await dbRead(() => prisma.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }), { label: "admin livraison" });
  return (
    <>
      <PageHeader title="Livraison" description="Zones desservies, frais et délais. Les frais sont affichés au client avant la confirmation." />
      <Panel title="Ajouter une zone" className="mb-6">
        <ActionForm action={saveDeliveryZone} submitLabel="Ajouter la zone" resetOnSuccess><ZoneFields /></ActionForm>
      </Panel>
      {zones.length === 0 && <p className="card p-6 text-sm text-slate2">Aucune zone configurée : la commande en ligne reste fermée tant qu&apos;aucune zone active n&apos;existe.</p>}
      <div className="space-y-3">
        {zones.map((z) => (
          <details key={z.id} className="card group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
              <span className="font-bold">{z.name}</span>
              <Pill tone={z.type === "PICKUP" ? "blue" : "night"}>{z.type === "PICKUP" ? "Retrait" : "Livraison"}</Pill>
              <span className="text-sm font-semibold">{z.fee === 0 ? "Gratuit" : formatXOF(z.fee)}</span>
              {z.delay && <span className="text-xs text-slate2">{z.delay}</span>}
              {!z.isActive && <Pill tone="gray">Inactive</Pill>}
              <span className="ml-auto text-xs font-bold text-brand group-open:hidden">Modifier</span>
            </summary>
            <div className="border-t border-mist-200 p-4">
              <ActionForm action={saveDeliveryZone}><ZoneFields z={z} /></ActionForm>
              <div className="mt-4 flex justify-end"><DeleteButton action={deleteDeliveryZone.bind(null, z.id)} confirmText={`Supprimer la zone « ${z.name} » ?`} /></div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}

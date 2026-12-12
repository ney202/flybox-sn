import Link from "next/link";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate, formatXOF, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import { PageHeader, Pill, paymentStatusTone } from "@/components/admin/ui";

export const metadata = { title: "Paiements" };

const STATUSES = Object.keys(PAYMENT_STATUS_LABELS);

export default async function PaymentsAdmin({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const { statut: raw } = await searchParams;
  const statut = (STATUSES.includes(raw ?? "") ? raw : "TO_VERIFY") as "TO_VERIFY";
  const [payments, counts] = await dbRead(
    () => Promise.all([
      prisma.payment.findMany({ where: { status: statut }, orderBy: { updatedAt: "desc" }, take: 100, include: { order: { select: { id: true, number: true, customerName: true, total: true } } } }),
      prisma.payment.groupBy({ by: ["status"], _count: true }),
    ]),
    { label: "admin paiements" },
  );
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader title="Paiements" description="Vérifiez manuellement les transferts Wave et Orange Money avant de les confirmer." />
      <div className="mb-4 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/paiements?statut=${s}`} className={`btn-sm btn ${s === statut ? "bg-night text-white" : "bg-white text-night border border-mist-300"}`}>
            {PAYMENT_STATUS_LABELS[s]} <span className="opacity-60">({count(s)})</span>
          </Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        {payments.length === 0 ? <p className="p-10 text-center text-sm text-slate2">Aucun paiement « {PAYMENT_STATUS_LABELS[statut]} ».</p> : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-mist-200 text-left text-xs uppercase tracking-wide text-slate2">
              <tr><th className="px-4 py-3">Commande</th><th className="px-3 py-3">Client</th><th className="px-3 py-3">Méthode</th><th className="px-3 py-3">Montant</th><th className="px-3 py-3">Référence</th><th className="px-3 py-3">Statut</th><th className="px-3 py-3">Mis à jour</th></tr>
            </thead>
            <tbody className="divide-y divide-mist-200">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-mist/60">
                  <td className="px-4 py-3 font-mono text-xs font-bold"><Link href={`/admin/commandes/${p.order.id}`} className="text-deep hover:text-brand">{p.order.number}</Link></td>
                  <td className="px-3 py-3">{p.order.customerName}</td>
                  <td className="px-3 py-3">{PAYMENT_METHOD_LABELS[p.method]}</td>
                  <td className="px-3 py-3 font-bold">{formatXOF(p.amount)}</td>
                  <td className="px-3 py-3 font-mono text-xs">{p.reference ?? "—"}{p.proofUrl && <span className="ml-2 badge bg-sky-50 text-sky-700">Capture</span>}</td>
                  <td className="px-3 py-3"><Pill tone={paymentStatusTone(p.status)}>{PAYMENT_STATUS_LABELS[p.status]}</Pill></td>
                  <td className="px-3 py-3 text-xs text-slate2">{formatDate(p.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

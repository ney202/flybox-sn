import Link from "next/link";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate, formatXOF, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import { formatSenegalPhone } from "@/lib/phone";
import { PageHeader, Pill, orderStatusTone, paymentStatusTone } from "@/components/admin/ui";

export const metadata = { title: "Commandes" };

const ORDER_ST = Object.keys(ORDER_STATUS_LABELS);
const PAY_ST = Object.keys(PAYMENT_STATUS_LABELS);
const METHODS = Object.keys(PAYMENT_METHOD_LABELS);

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 80);
  const statut = ORDER_ST.includes(sp.statut ?? "") ? sp.statut : undefined;
  const paiement = PAY_ST.includes(sp.paiement ?? "") ? sp.paiement : undefined;
  const methode = METHODS.includes(sp.methode ?? "") ? sp.methode : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const digits = q?.replace(/\D/g, "");

  const where: Prisma.OrderWhereInput = {
    ...(statut ? { status: statut as Prisma.EnumOrderStatusFilter["equals"] } : {}),
    ...(paiement ? { paymentStatus: paiement as Prisma.EnumPaymentStatusFilter["equals"] } : {}),
    ...(methode ? { paymentMethod: methode as Prisma.EnumPaymentMethodCodeFilter["equals"] } : {}),
    ...(q ? {
      OR: [
        { number: { contains: q.toUpperCase() } },
        { customerName: { contains: q, mode: "insensitive" } },
        ...(digits && digits.length >= 4 ? [{ customerPhone: { contains: digits.slice(-9) } }] : []),
      ],
    } : {}),
  };
  const [orders, total] = await dbRead(
    () => Promise.all([
      prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 30, take: 30, include: { _count: { select: { items: true } } } }),
      prisma.order.count({ where }),
    ]),
    { label: "admin commandes" },
  );
  const pages = Math.max(1, Math.ceil(total / 30));
  const qs = (p: number) => `?${new URLSearchParams(Object.entries({ q, statut, paiement, methode, page: String(p) }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <>
      <PageHeader title="Commandes" description={`${total} commande(s)`} />
      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <input name="q" defaultValue={q} placeholder="N°, nom ou téléphone…" className="input lg:col-span-2" />
        <select name="statut" defaultValue={statut ?? ""} className="input">
          <option value="">Tous statuts</option>
          {ORDER_ST.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
        </select>
        <select name="paiement" defaultValue={paiement ?? ""} className="input">
          <option value="">Tous paiements</option>
          {PAY_ST.map((s) => <option key={s} value={s}>{PAYMENT_STATUS_LABELS[s]}</option>)}
        </select>
        <div className="flex gap-2">
          <select name="methode" defaultValue={methode ?? ""} className="input">
            <option value="">Toutes méthodes</option>
            {METHODS.map((s) => <option key={s} value={s}>{PAYMENT_METHOD_LABELS[s]}</option>)}
          </select>
          <button className="btn-dark">OK</button>
        </div>
      </form>
      <div className="card overflow-x-auto">
        {orders.length === 0 ? <p className="p-10 text-center text-sm text-slate2">Aucune commande trouvée.</p> : (
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-mist-200 text-left text-xs uppercase tracking-wide text-slate2">
              <tr><th className="px-4 py-3">N°</th><th className="px-3 py-3">Client</th><th className="px-3 py-3">Articles</th><th className="px-3 py-3">Total</th><th className="px-3 py-3">Méthode</th><th className="px-3 py-3">Paiement</th><th className="px-3 py-3">Livraison</th><th className="px-3 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-mist-200">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-mist/60">
                  <td className="px-4 py-3 font-mono text-xs font-bold"><Link href={`/admin/commandes/${o.id}`} className="text-deep hover:text-brand">{o.number}</Link></td>
                  <td className="px-3 py-3"><span className="font-semibold">{o.customerName}</span><span className="block text-xs text-slate2">{formatSenegalPhone(o.customerPhone)}</span></td>
                  <td className="px-3 py-3">{o._count.items}</td>
                  <td className="px-3 py-3 font-bold">{formatXOF(o.total)}</td>
                  <td className="px-3 py-3 text-xs">{PAYMENT_METHOD_LABELS[o.paymentMethod]}</td>
                  <td className="px-3 py-3"><Pill tone={paymentStatusTone(o.paymentStatus)}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Pill></td>
                  <td className="px-3 py-3"><Pill tone={orderStatusTone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Pill></td>
                  <td className="px-3 py-3 text-xs text-slate2">{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="mt-4 flex justify-center gap-2 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="btn-outline btn-sm">Précédent</Link>}
          <span className="px-3 py-2 text-slate2">Page {page}/{pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="btn-outline btn-sm">Suivant</Link>}
        </div>
      )}
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Phone, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate, formatXOF, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import { formatSenegalPhone, telLink, whatsappLink } from "@/lib/phone";
import { PageHeader, Panel, Pill, orderStatusTone, paymentStatusTone } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { updateOrderStatus, updatePaymentStatus } from "@/app/admin/actions/orders";

export const metadata = { title: "Détail de la commande" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await dbRead(
    () => prisma.order.findUnique({
      where: { id },
      include: { items: true, payments: { orderBy: { createdAt: "desc" } }, history: { orderBy: { createdAt: "desc" } } },
    }),
    { label: "détail commande" },
  );
  if (!order) notFound();
  const payment = order.payments[0];
  const wa = whatsappLink(order.customerPhone, `Bonjour ${order.customerName}, concernant votre commande ${order.number} chez FLYBOX SN :`);

  return (
    <>
      <Link href="/admin/commandes" className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-slate2 hover:text-night"><ArrowLeft className="h-4 w-4" /> Commandes</Link>
      <PageHeader
        title={`Commande ${order.number}`}
        description={`Passée le ${formatDate(order.createdAt)}`}
        action={<div className="flex gap-2"><Pill tone={orderStatusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Pill><Pill tone={paymentStatusTone(order.paymentStatus)}>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</Pill></div>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Panel title="Articles commandés (prix au moment de la commande)">
            <ul className="divide-y divide-mist-200 text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-mist">
                    {i.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={i.imageUrl} alt="" className="h-full w-full object-contain p-1" />)}
                  </span>
                  <span className="flex-1">
                    <span className="font-bold">{i.productName}</span>{i.variantName && <span className="text-slate2"> · {i.variantName}</span>}
                    <span className="block text-xs text-slate2">{i.quantity} × {formatXOF(i.unitPrice)}{i.regularPrice > i.unitPrice && <> <span className="line-through">{formatXOF(i.regularPrice)}</span></>}</span>
                  </span>
                  <span className="font-bold">{formatXOF(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-mist-200 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate2">Sous-total</dt><dd>{formatXOF(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate2">{order.deliveryLabel}</dt><dd>{order.deliveryFee === 0 ? "Gratuit" : formatXOF(order.deliveryFee)}</dd></div>
              <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd className="text-brand">{formatXOF(order.total)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Paiement">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate2">Méthode</dt><dd className="font-bold">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd></div>
              <div><dt className="text-slate2">Montant attendu</dt><dd className="font-bold">{formatXOF(payment?.amount ?? order.total)}</dd></div>
              {payment?.reference && <div><dt className="text-slate2">Référence transmise</dt><dd className="font-mono font-bold">{payment.reference}</dd></div>}
              {payment?.verifiedAt && <div><dt className="text-slate2">Vérifié le</dt><dd>{formatDate(payment.verifiedAt)}</dd></div>}
              {payment?.proofUrl && (
                <div className="sm:col-span-2"><dt className="text-slate2">Preuve envoyée par le client</dt>
                  <dd className="mt-2"><a href={payment.proofUrl} target="_blank" rel="noopener noreferrer" className="inline-block overflow-hidden rounded-xl border border-mist-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={payment.proofUrl} alt="Preuve de paiement" className="max-h-72" />
                  </a></dd></div>
              )}
            </dl>
            {order.paymentMethod !== "CASH_ON_DELIVERY" && order.paymentStatus === "TO_VERIFY" && (
              <p className="mt-4 rounded-xl bg-brand-50 p-3 text-xs font-semibold text-brand-700">Vérifiez dans votre application {PAYMENT_METHOD_LABELS[order.paymentMethod]} la réception de {formatXOF(order.total)} avant de confirmer. Une preuve seule ne suffit pas.</p>
            )}
            <div className="mt-4 border-t border-mist-200 pt-4">
              <ActionForm action={updatePaymentStatus} submitLabel="Mettre à jour le paiement">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="expected" value={order.paymentStatus} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <select name="paymentStatus" defaultValue={order.paymentStatus} className="input">
                    {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <input name="note" className="input" placeholder="Note interne (facultatif)" maxLength={500} />
                </div>
              </ActionForm>
            </div>
          </Panel>

          <Panel title="Historique">
            <ol className="space-y-3 text-sm">
              {order.history.map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  <div>
                    <p className="font-semibold">
                      {h.kind === "ORDER" ? "Commande" : "Paiement"} : {h.fromValue ? `${(h.kind === "ORDER" ? ORDER_STATUS_LABELS : PAYMENT_STATUS_LABELS)[h.fromValue]} → ` : ""}{(h.kind === "ORDER" ? ORDER_STATUS_LABELS : PAYMENT_STATUS_LABELS)[h.toValue] ?? h.toValue}
                    </p>
                    <p className="text-xs text-slate2">{formatDate(h.createdAt)}{h.actorName ? ` · ${h.actorName}` : ""}{h.note ? ` · ${h.note}` : ""}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Client">
            <p className="font-bold">{order.customerName}</p>
            <p className="text-sm text-slate2">{formatSenegalPhone(order.customerPhone)}</p>
            <div className="mt-3 flex gap-2">
              {telLink(order.customerPhone) && <a href={telLink(order.customerPhone)!} className="btn-outline btn-sm"><Phone className="h-4 w-4" /> Appeler</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
            </div>
            <p className="mt-4 text-sm font-semibold">Livraison</p>
            <p className="text-sm text-slate2">{order.addressLine}<br />{order.city}<br />{order.deliveryLabel}</p>
            {order.notes && <p className="mt-3 rounded-lg bg-mist p-3 text-sm">{order.notes}</p>}
            <Link href={`/commande/${order.number}?t=${order.accessToken}`} target="_blank" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-deep hover:text-brand"><ExternalLink className="h-3.5 w-3.5" /> Page de suivi client</Link>
          </Panel>
          <Panel title="Statut de la commande">
            {order.status === "CANCELLED" ? <p className="text-sm text-slate2">Commande annulée.</p> : (
              <ActionForm action={updateOrderStatus} submitLabel="Mettre à jour">
                <input type="hidden" name="orderId" value={order.id} />
                <div className="space-y-3">
                  <select name="status" defaultValue={order.status} className="input">
                    {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <input name="note" className="input" placeholder="Note (facultatif)" maxLength={500} />
                </div>
              </ActionForm>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

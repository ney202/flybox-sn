import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Banknote, Smartphone } from "lucide-react";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate, formatXOF, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import { formatSenegalPhone } from "@/lib/phone";
import { ProofForm } from "@/components/checkout/ProofForm";
import { CopyButton } from "@/components/ui/CopyButton";
import { isStorageConfigured } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ma commande", robots: { index: false, follow: false } };

const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string }> }) {
  const { number } = await params;
  const { t } = await searchParams;
  if (!t || !/^FBX-\d{6}-[A-Z0-9]{6}$/.test(number)) notFound();

  const order = await dbRead(
    () =>
      prisma.order.findUnique({
        where: { number },
        include: { items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      }),
    { label: "suivi commande" },
  );
  // Accès protégé par un jeton secret (pas d'énumération possible des commandes).
  if (!order || !safeEq(order.accessToken, t)) notFound();

  const config = order.paymentMethod !== "CASH_ON_DELIVERY"
    ? await dbRead(() => prisma.paymentMethodConfig.findUnique({ where: { code: order.paymentMethod } }), { label: "config paiement" })
    : null;
  const payment = order.payments[0];
  const mobile = order.paymentMethod !== "CASH_ON_DELIVERY";
  const canSendProof = mobile && config?.allowProof && order.paymentStatus === "PENDING" && order.status !== "CANCELLED";

  return (
    <div className="container-x max-w-4xl py-10">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-9 w-9" /></span>
        <h1 className="mt-5 text-3xl font-extrabold">Merci {order.customerName.split(" ")[0]} !</h1>
        <p className="mt-2 text-slate2">Votre commande a bien été enregistrée.</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-mist px-4 py-2 font-mono text-sm font-bold">
          N° {order.number} <CopyButton value={order.number} />
        </p>
        <p className="mt-3 text-xs text-slate2">Conservez cette page (ajoutez-la à vos favoris) pour suivre votre commande.</p>
      </div>

      {mobile && order.paymentStatus === "PENDING" && config && (
        <section className="mt-10 overflow-hidden rounded-2xl border-2 border-brand">
          <div className="flex items-center gap-3 bg-brand px-6 py-4 text-white">
            <Smartphone className="h-6 w-6" />
            <h2 className="text-lg font-extrabold text-white">Payer avec {config.label}</h2>
          </div>
          <div className="grid gap-6 p-6 sm:grid-cols-2">
            <dl className="space-y-4 text-sm">
              <div><dt className="text-slate2">Montant exact à envoyer</dt><dd className="flex items-center gap-2 text-2xl font-extrabold text-night">{formatXOF(order.total)} <CopyButton value={String(order.total)} /></dd></div>
              {config.phoneNumber ? (
                <div><dt className="text-slate2">Numéro {config.label}</dt><dd className="flex items-center gap-2 text-xl font-extrabold">{formatSenegalPhone(config.phoneNumber)} <CopyButton value={config.phoneNumber.replace("+221", "")} /></dd></div>
              ) : (
                <div className="rounded-xl bg-mist p-3 text-slate2">Le numéro de paiement vous sera communiqué par notre équipe.</div>
              )}
              {config.beneficiaryName && <div><dt className="text-slate2">Bénéficiaire</dt><dd className="font-bold">{config.beneficiaryName}</dd></div>}
              <div><dt className="text-slate2">Référence à indiquer</dt><dd className="font-mono font-bold">{order.number}</dd></div>
            </dl>
            <div className="text-sm leading-6 text-night/85">
              <p className="font-bold">Instructions</p>
              <p className="mt-1 whitespace-pre-line">{config.instructions || `Envoyez le montant exact au numéro ${config.label} indiqué, puis renseignez ci-dessous la référence de la transaction.`}</p>
              <p className="mt-4 rounded-xl bg-mist p-3 text-xs text-slate2">Votre paiement sera vérifié manuellement par notre équipe avant la confirmation de la commande.</p>
            </div>
          </div>
          {canSendProof && (
            <div className="border-t border-mist-200 p-6">
              <ProofForm number={order.number} token={t} allowFile={isStorageConfigured()} />
            </div>
          )}
        </section>
      )}

      {mobile && order.paymentStatus === "TO_VERIFY" && (
        <p className="mt-10 flex items-start gap-3 rounded-2xl bg-sky-50 p-5 text-sm text-sky-900">
          <Clock className="mt-0.5 h-5 w-5 shrink-0" /> Merci ! Votre référence de paiement{payment?.reference ? ` (${payment.reference})` : ""} a été transmise. Notre équipe vérifie la réception du transfert.
        </p>
      )}

      {order.paymentMethod === "CASH_ON_DELIVERY" && (
        <p className="mt-10 flex items-start gap-3 rounded-2xl bg-mist p-5 text-sm">
          <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-deep" /> Vous réglerez <strong className="mx-1">{formatXOF(order.total)}</strong> à la réception de votre commande. Nous vous contacterons au {formatSenegalPhone(order.customerPhone)} pour organiser la livraison.
        </p>
      )}

      <section className="card mt-8 p-6">
        <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <p><span className="text-slate2">Date :</span> <strong>{formatDate(order.createdAt)}</strong></p>
          <p><span className="text-slate2">Commande :</span> <strong>{ORDER_STATUS_LABELS[order.status]}</strong></p>
          <p><span className="text-slate2">Paiement :</span> <strong>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</strong></p>
        </div>
        <ul className="mt-5 divide-y divide-mist-200 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-3">
              <span>{i.quantity} × {i.productName}{i.variantName ? ` (${i.variantName})` : ""}</span>
              <span className="font-bold">{formatXOF(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-2 border-t border-mist-200 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-slate2">Sous-total</dt><dd>{formatXOF(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate2">{order.deliveryLabel}</dt><dd>{order.deliveryFee === 0 ? "Gratuit" : formatXOF(order.deliveryFee)}</dd></div>
          <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd className="text-brand">{formatXOF(order.total)}</dd></div>
        </dl>
        <p className="mt-4 text-sm text-slate2">Livraison : {order.addressLine}, {order.city}</p>
      </section>
      <div className="mt-8 text-center"><Link href="/produits" className="btn-outline">Continuer mes achats</Link></div>
    </div>
  );
}

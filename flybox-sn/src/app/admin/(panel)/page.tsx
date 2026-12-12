import Link from "next/link";
import { Package, Eye, AlertTriangle, ShoppingCart, Clock, CheckCircle2, CreditCard, TrendingUp, Settings2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate, formatXOF, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/format";
import { PageHeader, Panel, Pill, orderStatusTone, paymentStatusTone } from "@/components/admin/ui";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard() {
  const [products, published, outOfStock, orders, pending, confirmed, toVerify, sales, recent, settings, zones, methods] = await dbRead(
    () =>
      Promise.all([
        prisma.product.count(),
        prisma.product.count({ where: { status: "PUBLISHED" } }),
        prisma.product.count({ where: { OR: [{ availability: "OUT_OF_STOCK" }, { stock: 0 }] } }),
        prisma.order.count(),
        prisma.order.count({ where: { status: "PENDING" } }),
        prisma.order.count({ where: { status: { in: ["CONFIRMED", "PREPARING", "SHIPPED"] } } }),
        prisma.order.count({ where: { paymentStatus: "TO_VERIFY" } }),
        prisma.order.aggregate({ where: { paymentStatus: "PAID" }, _sum: { total: true }, _count: true }),
        prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
        prisma.shopSettings.findUnique({ where: { id: "main" }, select: { manageStock: true, phone: true, whatsapp: true } }),
        prisma.deliveryZone.count({ where: { isActive: true } }),
        prisma.paymentMethodConfig.count({ where: { isEnabled: true } }),
      ]),
    { label: "tableau de bord" },
  );

  const stats = [
    { label: "Produits", value: products, icon: Package, href: "/admin/produits" },
    { label: "Produits publiés", value: published, icon: Eye, href: "/admin/produits?statut=PUBLISHED" },
    ...(settings?.manageStock ? [{ label: "En rupture", value: outOfStock, icon: AlertTriangle, href: "/admin/produits?stock=rupture" }] : []),
    { label: "Commandes", value: orders, icon: ShoppingCart, href: "/admin/commandes" },
    { label: "En attente", value: pending, icon: Clock, href: "/admin/commandes?statut=PENDING", highlight: pending > 0 },
    { label: "Confirmées / en cours", value: confirmed, icon: CheckCircle2, href: "/admin/commandes?statut=CONFIRMED" },
    { label: "Paiements à vérifier", value: toVerify, icon: CreditCard, href: "/admin/paiements", highlight: toVerify > 0 },
    { label: "Ventes encaissées", value: formatXOF(sales._sum.total ?? 0), sub: `${sales._count} commande(s) payée(s)`, icon: TrendingUp, href: "/admin/paiements?statut=PAID" },
  ];

  const todo = [
    zones === 0 && { text: "Configurez au moins une zone de livraison", href: "/admin/livraison" },
    methods === 0 && { text: "Activez au moins un mode de paiement", href: "/admin/modes-de-paiement" },
    !settings?.phone && !settings?.whatsapp && { text: "Renseignez votre téléphone ou WhatsApp", href: "/admin/boutique" },
    products === 0 && { text: "Ajoutez votre premier produit", href: "/admin/produits/nouveau" },
  ].filter(Boolean) as { text: string; href: string }[];

  return (
    <>
      <PageHeader title="Tableau de bord" description="Vue d'ensemble de la boutique FLYBOX SN." />
      {todo.length > 0 && (
        <div className="mb-6 rounded-2xl border border-brand/30 bg-brand-50 p-5">
          <p className="flex items-center gap-2 font-extrabold text-brand-700"><Settings2 className="h-5 w-5" /> Pour ouvrir les commandes</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {todo.map((t) => <li key={t.href}><Link href={t.href} className="font-semibold text-night underline-offset-2 hover:underline">→ {t.text}</Link></li>)}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={`card p-4 transition hover:shadow-lift sm:p-5 ${s.highlight ? "ring-2 ring-brand" : ""}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-slate2">{s.label}</p>
              <s.icon className={`h-5 w-5 ${s.highlight ? "text-brand" : "text-deep/50"}`} />
            </div>
            <p className="mt-3 text-2xl font-extrabold">{s.value}</p>
            {"sub" in s && s.sub && <p className="mt-1 text-xs text-slate2">{s.sub}</p>}
          </Link>
        ))}
      </div>
      <Panel title="Dernières commandes" className="mt-6" action={<Link href="/admin/commandes" className="text-sm font-bold text-brand">Tout voir</Link>}>
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate2">Aucune commande pour le moment.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate2">
                <tr><th className="px-5 py-2 sm:px-6">N°</th><th className="px-3 py-2">Client</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Commande</th><th className="px-3 py-2">Paiement</th><th className="px-3 py-2">Date</th></tr>
              </thead>
              <tbody className="divide-y divide-mist-200">
                {recent.map((o) => (
                  <tr key={o.id} className="hover:bg-mist/60">
                    <td className="px-5 py-3 font-mono text-xs font-bold sm:px-6"><Link href={`/admin/commandes/${o.id}`} className="hover:text-brand">{o.number}</Link></td>
                    <td className="px-3 py-3">{o.customerName}</td>
                    <td className="px-3 py-3 font-bold">{formatXOF(o.total)}</td>
                    <td className="px-3 py-3"><Pill tone={orderStatusTone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Pill></td>
                    <td className="px-3 py-3"><Pill tone={paymentStatusTone(o.paymentStatus)}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Pill></td>
                    <td className="px-3 py-3 text-xs text-slate2">{formatDate(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

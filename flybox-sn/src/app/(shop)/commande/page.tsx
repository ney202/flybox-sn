import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Commande", robots: { index: false } };

export default async function CheckoutPage() {
  const [zones, methods] = await dbRead(
    () =>
      Promise.all([
        prisma.deliveryZone.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, region: true, type: true, fee: true, freeFrom: true, delay: true, description: true },
        }),
        prisma.paymentMethodConfig.findMany({
          where: { isEnabled: true },
          orderBy: { sortOrder: "asc" },
          select: { code: true, label: true, instructions: true },
        }),
      ]),
    { label: "paramètres commande" },
  );

  return (
    <div className="container-x py-10">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Finaliser ma commande</h1>
      <p className="mt-2 text-sm text-slate2">Aucun compte n&apos;est nécessaire. Vos informations servent uniquement à la livraison.</p>
      <CheckoutFlow zones={zones} methods={methods} />
    </div>
  );
}

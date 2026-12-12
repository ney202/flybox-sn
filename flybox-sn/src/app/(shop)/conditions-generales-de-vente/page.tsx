import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { getShopSettingsRow } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conditions générales de vente", alternates: { canonical: "/conditions-generales-de-vente" } };

const FALLBACK = `## Objet
Les présentes conditions régissent les ventes réalisées sur le site FLYBOX SN.

## Prix
Les prix sont indiqués en francs CFA (XOF), toutes taxes comprises. Les frais de livraison sont affichés avant la validation de la commande.

## Commande
La commande est enregistrée après validation du récapitulatif. Un numéro de commande unique est attribué.

## Paiement
Les modes de paiement proposés sont ceux affichés lors de la commande. Les paiements par transfert mobile sont vérifiés manuellement avant confirmation de la commande.

## Livraison
Les zones, frais et délais indicatifs sont affichés lors de la commande.

Ce texte est un modèle provisoire : la boutique doit le compléter depuis l'espace d'administration.`;

export default async function CgvPage() {
  const s = await getShopSettingsRow().catch(() => null);
  return <LegalPage title="Conditions générales de vente" content={s?.cgvContent ?? null} fallback={FALLBACK} />;
}

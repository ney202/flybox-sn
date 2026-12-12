import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { getShopSettingsRow } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/politique-de-confidentialite" } };

const FALLBACK = `## Données collectées
Lors d'une commande, FLYBOX SN collecte votre nom, votre numéro de téléphone et votre adresse de livraison, ainsi que la référence de paiement que vous transmettez.

## Utilisation
Ces données servent uniquement au traitement, à la livraison et au suivi de votre commande. Elles ne sont ni vendues ni cédées.

## Panier
Votre panier est enregistré dans votre navigateur (stockage local) et n'est pas transmis tant que vous ne passez pas commande.

## Vos droits
Vous pouvez demander l'accès, la rectification ou la suppression de vos données en nous contactant.

Ce texte est un modèle provisoire : la boutique doit le compléter depuis l'espace d'administration.`;

export default async function PrivacyPage() {
  const s = await getShopSettingsRow().catch(() => null);
  return <LegalPage title="Politique de confidentialité" content={s?.privacyContent ?? null} fallback={FALLBACK} />;
}

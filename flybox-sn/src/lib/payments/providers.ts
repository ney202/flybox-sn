import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Architecture des paiements.
 *
 * AUJOURD'HUI (mode « manuel ») :
 *  - Paiement à la livraison : le client paie à la réception.
 *  - Wave / Orange Money : le site AFFICHE le numéro marchand configuré,
 *    le bénéficiaire, le montant exact et les instructions. Ce n'est PAS
 *    une intégration automatique : l'administrateur vérifie le transfert et
 *    confirme manuellement. Une preuve envoyée par le client fait seulement
 *    passer le paiement à « À vérifier », jamais à « Payé ».
 *
 * DEMAIN (API officielles) :
 *  - Implémenter `PaymentProvider` pour Wave (Checkout API) et Orange Money
 *    (Web Payment / M Money API) une fois les accès marchands obtenus.
 *  - Les notifications (webhooks) arrivent sur /api/webhooks/[provider] :
 *    signature vérifiée (HMAC, comparaison à temps constant), puis traitement
 *    idempotent grâce à la contrainte UNIQUE `Payment.providerTxId`.
 */

export type PaymentMethodCode = "CASH_ON_DELIVERY" | "WAVE" | "ORANGE_MONEY";

export interface CheckoutSession {
  redirectUrl: string;
  providerReference: string;
}

export interface VerifiedWebhookEvent {
  providerTxId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  status: "PAID" | "FAILED";
  raw: unknown;
}

export interface PaymentProvider {
  code: PaymentMethodCode;
  /** true seulement si les identifiants API officiels sont configurés. */
  isApiEnabled(): boolean;
  /** Crée une session de paiement chez le fournisseur (intégration future). */
  createCheckout?(order: { number: string; total: number }): Promise<CheckoutSession>;
  /** Vérifie la signature d'une notification et l'interprète. */
  parseWebhook?(rawBody: string, headers: Headers): Promise<VerifiedWebhookEvent | null>;
}

/** Comparaison HMAC-SHA256 à temps constant (utilitaire pour les webhooks). */
export function verifyHmacSha256(payload: string, signatureHex: string | null, secret: string): boolean {
  if (!signatureHex || !secret) return false;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex.replace(/^sha256=/, ""), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const waveProvider: PaymentProvider = {
  code: "WAVE",
  isApiEnabled: () => Boolean(process.env.WAVE_API_KEY && process.env.WAVE_WEBHOOK_SECRET),
  // À implémenter avec la documentation officielle Wave Business après
  // obtention de l'accès marchand. Ne pas activer sans tests en sandbox.
};

const orangeMoneyProvider: PaymentProvider = {
  code: "ORANGE_MONEY",
  isApiEnabled: () =>
    Boolean(process.env.ORANGE_MONEY_CLIENT_ID && process.env.ORANGE_MONEY_CLIENT_SECRET && process.env.ORANGE_MONEY_WEBHOOK_SECRET),
};

const codProvider: PaymentProvider = { code: "CASH_ON_DELIVERY", isApiEnabled: () => false };

export const providers: Record<string, PaymentProvider> = {
  wave: waveProvider,
  "orange-money": orangeMoneyProvider,
  cod: codProvider,
};

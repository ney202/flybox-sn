"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, MapPin, Store, Wallet, Banknote, Smartphone } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useQuote } from "@/components/cart/useQuote";
import { fetchJson } from "@/lib/client-fetch";
import { formatXOF } from "@/lib/format";
import { isValidSenegalPhone } from "@/lib/phone";

type Zone = { id: string; name: string; region: string | null; type: "DELIVERY" | "PICKUP"; fee: number; freeFrom: number | null; delay: string | null; description: string | null };
type Method = { code: "CASH_ON_DELIVERY" | "WAVE" | "ORANGE_MONEY"; label: string; instructions: string | null };

const METHOD_ICON = { CASH_ON_DELIVERY: Banknote, WAVE: Smartphone, ORANGE_MONEY: Wallet };
const KEY_STORAGE = "flybox-checkout-key";

/** Clé d'idempotence stable pour cette tentative de commande. */
function getIdempotencyKey(): string {
  try {
    const existing = sessionStorage.getItem(KEY_STORAGE);
    if (existing) return existing;
  } catch { /* ignore */ }
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  try { sessionStorage.setItem(KEY_STORAGE, key); } catch { /* ignore */ }
  return key;
}

export function CheckoutFlow({ zones, methods }: { zones: Zone[]; methods: Method[] }) {
  const router = useRouter();
  const { items, ready, clear } = useCart();
  const [step, setStep] = useState<"form" | "review">("form");
  const [form, setForm] = useState({ customerName: "", customerPhone: "", addressLine: "", city: "", notes: "" });
  const [zoneId, setZoneId] = useState<string>(zones.length === 1 ? zones[0].id : "");
  const [method, setMethod] = useState<Method["code"] | "">(methods.length === 1 ? methods[0].code : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [retryInfo, setRetryInfo] = useState(false);
  const { quote, loading, waking, error, retry } = useQuote(items, ready, zoneId || null);

  const zone = useMemo(() => zones.find((z) => z.id === zoneId), [zones, zoneId]);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!ready) return <div className="mt-8 h-60 animate-pulse rounded-2xl bg-mist" />;
  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-2xl bg-mist p-10 text-center">
        <p className="font-bold">Votre panier est vide.</p>
        <Link href="/produits" className="btn-dark mt-5">Voir le catalogue</Link>
      </div>
    );
  }
  if (zones.length === 0 || methods.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-mist-300 bg-mist p-8">
        <p className="flex items-center gap-2 font-extrabold"><AlertTriangle className="h-5 w-5 text-brand" /> Commande en ligne momentanément indisponible</p>
        <p className="mt-2 text-sm text-slate2">
          {zones.length === 0 ? "Les zones de livraison sont en cours de configuration." : "Les modes de paiement sont en cours de configuration."} Contactez-nous pour passer commande.
        </p>
        <Link href="/contact" className="btn-dark mt-5">Nous contacter</Link>
      </div>
    );
  }

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.customerName.trim().length < 3) e.customerName = "Indiquez votre nom complet";
    if (!isValidSenegalPhone(form.customerPhone)) e.customerPhone = "Numéro sénégalais invalide (ex. 77 123 45 67)";
    if (form.addressLine.trim().length < 4) e.addressLine = "Indiquez votre adresse de livraison";
    if (form.city.trim().length < 2) e.city = "Indiquez votre ville ou commune";
    if (!zoneId) e.zone = "Choisissez une zone de livraison";
    if (!method) e.method = "Choisissez un mode de paiement";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Réessais sûrs : la clé d'idempotence empêche toute commande en double.
      const res = await fetchJson<{ number: string; token: string }>("/api/orders", {
        method: "POST",
        retries: 3,
        onRetry: () => setRetryInfo(true),
        body: JSON.stringify({
          idempotencyKey: getIdempotencyKey(),
          items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
          ...form,
          deliveryZoneId: zoneId,
          paymentMethod: method,
        }),
      });
      try { sessionStorage.removeItem(KEY_STORAGE); } catch { /* ignore */ }
      clear();
      router.replace(`/commande/${res.number}?t=${encodeURIComponent(res.token)}`);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Erreur inattendue");
      setSubmitting(false);
      setRetryInfo(false);
    }
  };

  const summary = (
    <aside className="card h-fit p-6 lg:sticky lg:top-28">
      <h2 className="text-lg font-extrabold">Votre commande</h2>
      <ul className="mt-4 divide-y divide-mist-200 text-sm">
        {(quote?.lines ?? []).map((l) => (
          <li key={`${l.productId}:${l.variantId}`} className="flex justify-between gap-3 py-2.5">
            <span className="min-w-0"><span className="font-semibold">{l.quantity} ×</span> {l.name}{l.variantName ? ` (${l.variantName})` : ""}
              {!l.available && <span className="block text-xs font-bold text-red-600">{l.issue}</span>}</span>
            <span className="shrink-0 font-bold">{formatXOF(l.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {error ? (
        <div className="mt-3 rounded-xl bg-mist p-3 text-sm">{error} <button className="ml-1 font-bold text-brand" onClick={retry}>Réessayer</button></div>
      ) : (
        <dl className="mt-3 space-y-2 border-t border-mist-200 pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate2">Sous-total</dt><dd className="font-bold">{quote ? formatXOF(quote.subtotal) : "…"}</dd></div>
          <div className="flex justify-between"><dt className="text-slate2">{zone?.type === "PICKUP" ? "Retrait" : "Livraison"}</dt>
            <dd className="font-bold">{!zoneId ? <span className="font-normal text-slate2">Choisissez une zone</span> : !quote || quote.deliveryFee === null || loading ? "…" : quote.deliveryFee === 0 ? <span className="text-emerald-700">Gratuit</span> : formatXOF(quote.deliveryFee)}</dd></div>
          <div className="flex justify-between border-t border-mist-200 pt-3 text-base"><dt className="font-extrabold">Total</dt><dd className="font-extrabold text-brand">{quote ? formatXOF(quote.total) : "…"}</dd></div>
        </dl>
      )}
      {waking && <p className="mt-3 text-xs font-semibold text-slate2">Initialisation du serveur, veuillez patienter...</p>}
    </aside>
  );

  if (step === "review") {
    const m = methods.find((x) => x.code === method)!;
    return (
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <button onClick={() => setStep("form")} className="inline-flex items-center gap-1.5 text-sm font-bold text-deep hover:text-brand"><ArrowLeft className="h-4 w-4" /> Modifier mes informations</button>
          <section className="card p-6">
            <h2 className="text-lg font-extrabold">Vérifiez votre commande</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-slate2">Nom</dt><dd className="font-bold">{form.customerName}</dd></div>
              <div><dt className="text-slate2">Téléphone</dt><dd className="font-bold">{form.customerPhone}</dd></div>
              <div className="sm:col-span-2"><dt className="text-slate2">Adresse</dt><dd className="font-bold">{form.addressLine}, {form.city}</dd></div>
              <div><dt className="text-slate2">{zone?.type === "PICKUP" ? "Retrait" : "Livraison"}</dt><dd className="font-bold">{zone?.name}{zone?.delay ? ` · ${zone.delay}` : ""}</dd></div>
              <div><dt className="text-slate2">Paiement</dt><dd className="font-bold">{m.label}</dd></div>
              {form.notes && <div className="sm:col-span-2"><dt className="text-slate2">Informations complémentaires</dt><dd>{form.notes}</dd></div>}
            </dl>
            {method !== "CASH_ON_DELIVERY" && (
              <p className="mt-5 rounded-xl bg-brand-50 p-4 text-sm text-brand-700">
                Après validation, le numéro {m.label}, le bénéficiaire et le montant exact à envoyer vous seront affichés. Votre commande sera confirmée après vérification du paiement par notre équipe.
              </p>
            )}
          </section>
          {submitError && <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700" role="alert">{submitError}</p>}
          <button onClick={submit} disabled={submitting || !quote || quote.hasIssues || loading} className="btn-primary w-full py-4 text-base">
            {submitting ? <><Loader2 className="h-5 w-5 animate-spin" /> {retryInfo ? "Initialisation du serveur…" : "Enregistrement…"}</> : <><CheckCircle2 className="h-5 w-5" /> Confirmer la commande · {quote ? formatXOF(quote.total) : ""}</>}
          </button>
        </div>
        {summary}
      </div>
    );
  }

  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`c-${k}`} className="label">{label}</label>
      <input id={`c-${k}`} className="input" value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="mt-1 text-xs font-semibold text-red-600">{errors[k]}</p>}
    </div>
  );

  return (
    <form
      className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]"
      onSubmit={(e) => { e.preventDefault(); if (validate()) { setStep("review"); window.scrollTo({ top: 0, behavior: "smooth" }); } }}
      noValidate
    >
      <div className="space-y-6">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">1. Vos coordonnées</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {field("customerName", "Nom complet *", { autoComplete: "name", maxLength: 120 })}
            {field("customerPhone", "Téléphone *", { autoComplete: "tel", inputMode: "tel", placeholder: "77 123 45 67", maxLength: 20 })}
            <div className="sm:col-span-2">{field("addressLine", "Adresse de livraison *", { autoComplete: "street-address", placeholder: "Quartier, rue, repère…", maxLength: 300 })}</div>
            {field("city", "Ville ou commune *", { autoComplete: "address-level2", maxLength: 120 })}
            <div className="sm:col-span-2">
              <label htmlFor="c-notes" className="label">Informations complémentaires <span className="font-normal text-slate2">(facultatif)</span></label>
              <textarea id="c-notes" rows={3} className="input" value={form.notes} onChange={set("notes")} maxLength={1000} />
            </div>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-extrabold">2. Livraison</h2>
          <div className="mt-4 grid gap-3">
            {zones.map((z) => {
              const Icon = z.type === "PICKUP" ? Store : MapPin;
              return (
                <label key={z.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${zoneId === z.id ? "border-brand bg-brand-50/50" : "border-mist-200 hover:border-mist-300"}`}>
                  <input type="radio" name="zone" value={z.id} checked={zoneId === z.id} onChange={() => setZoneId(z.id)} className="mt-1 accent-[#FF7900]" />
                  <Icon className="mt-0.5 h-5 w-5 text-deep" />
                  <span className="flex-1">
                    <span className="flex flex-wrap justify-between gap-2 font-bold">
                      <span>{z.name}{z.region ? <span className="font-semibold text-slate2"> · {z.region}</span> : null}</span>
                      <span>{z.fee === 0 ? <span className="text-emerald-700">Gratuit</span> : formatXOF(z.fee)}</span>
                    </span>
                    {(z.delay || z.freeFrom || z.description) && (
                      <span className="mt-1 block text-xs text-slate2">
                        {[z.delay, z.freeFrom ? `Gratuit dès ${formatXOF(z.freeFrom)}` : null, z.description].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.zone && <p className="mt-2 text-xs font-semibold text-red-600">{errors.zone}</p>}
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-extrabold">3. Mode de paiement</h2>
          <div className="mt-4 grid gap-3">
            {methods.map((m) => {
              const Icon = METHOD_ICON[m.code];
              return (
                <label key={m.code} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${method === m.code ? "border-brand bg-brand-50/50" : "border-mist-200 hover:border-mist-300"}`}>
                  <input type="radio" name="method" value={m.code} checked={method === m.code} onChange={() => setMethod(m.code)} className="mt-1 accent-[#FF7900]" />
                  <Icon className="mt-0.5 h-5 w-5 text-deep" />
                  <span className="flex-1">
                    <span className="block font-bold">{m.label}</span>
                    {m.code === "CASH_ON_DELIVERY" && m.instructions && <span className="mt-1 block text-xs text-slate2">{m.instructions}</span>}
                    {m.code !== "CASH_ON_DELIVERY" && <span className="mt-1 block text-xs text-slate2">Les instructions de paiement s&apos;affichent après validation.</span>}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.method && <p className="mt-2 text-xs font-semibold text-red-600">{errors.method}</p>}
        </section>

        <button type="submit" className="btn-dark w-full py-4 text-base" disabled={!quote || quote.hasIssues}>Vérifier ma commande</button>
      </div>
      {summary}
    </form>
  );
}

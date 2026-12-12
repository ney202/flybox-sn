"use client";

/* eslint-disable @next/next/no-img-element */
import { startTransition, useActionState, useState } from "react";
import { AlertCircle, Copy, Loader2, ShieldCheck, ShieldOff, ShieldPlus } from "lucide-react";
import { Panel, Pill } from "@/components/admin/ui";
import {
  begin2faAction,
  enable2faAction,
  disable2faAction,
  regenerateRecoveryCodesAction,
  type TwoFactorSetup,
  type Enable2faState,
  type ActionState,
} from "@/app/admin/actions/account";

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <div className="rounded-xl border-2 border-brand bg-brand-50/40 p-4">
      <p className="flex items-center gap-2 font-extrabold text-brand-700"><ShieldCheck className="h-5 w-5" /> Codes de récupération</p>
      <p className="mt-1 text-sm text-night/80">
        Conservez ces codes en lieu sûr. Chacun ne fonctionne <strong>qu&apos;une seule fois</strong> et remplace votre téléphone
        si vous le perdez. Ils ne seront <strong>plus jamais affichés</strong>.
      </p>
      <ul className="my-4 grid grid-cols-2 gap-2 font-mono text-sm">
        {codes.map((c) => <li key={c} className="rounded-lg bg-white px-3 py-2 text-center font-bold tracking-wider">{c}</li>)}
      </ul>
      <div className="flex gap-2">
        <button type="button" onClick={() => navigator.clipboard?.writeText(codes.join("\n")).catch(() => {})} className="btn-outline btn-sm"><Copy className="h-4 w-4" /> Copier</button>
        <button type="button" onClick={onDone} className="btn-dark btn-sm">J&apos;ai enregistré mes codes</button>
      </div>
    </div>
  );
}

export function TwoFactorPanel({ enabled, activatedAt, recoveryRemaining }: { enabled: boolean; activatedAt: string | null; recoveryRemaining: number }) {
  const [setup, beginSetup, beginPending] = useActionState<TwoFactorSetup, FormData>(begin2faAction, {});
  const [enableState, enable, enablePending] = useActionState<Enable2faState, FormData>(enable2faAction, null);
  const [disableState, disable, disablePending] = useActionState<ActionState, FormData>(disable2faAction, null);
  const [regenState, regen, regenPending] = useActionState<Enable2faState, FormData>(regenerateRecoveryCodesAction, null);
  const [showCodes, setShowCodes] = useState(true);

  const submit = (fn: (fd: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => fn(fd));
  };

  // Codes fraîchement générés (activation ou régénération).
  const freshCodes = enableState?.codes ?? regenState?.codes;
  if (freshCodes && showCodes) {
    return (
      <Panel title="Double authentification (2FA)">
        <RecoveryCodes codes={freshCodes} onDone={() => { setShowCodes(false); location.reload(); }} />
      </Panel>
    );
  }

  if (enabled) {
    return (
      <Panel title="Double authentification (2FA)" action={<Pill tone="green">Activée</Pill>}>
        <p className="text-sm text-slate2">
          Activée le {activatedAt ?? "—"}. Codes de récupération restants : <strong>{recoveryRemaining}</strong>.
        </p>

        <details className="group mt-4 rounded-xl border border-mist-200">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-deep" /> Régénérer les codes de récupération</summary>
          <form className="space-y-3 border-t border-mist-200 p-4" onSubmit={submit(regen)}>
            <p className="text-xs text-slate2">Les anciens codes seront invalidés.</p>
            <div><label className="label">Mot de passe actuel</label><input name="current" type="password" required className="input" /></div>
            <div className="flex items-center gap-3">
              <button className="btn-dark btn-sm" disabled={regenPending}>{regenPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Générer de nouveaux codes</button>
              {regenState?.error && <span className="text-sm font-semibold text-red-600">{regenState.error}</span>}
            </div>
          </form>
        </details>

        <details className="group mt-3 rounded-xl border border-red-200">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 text-sm font-bold text-red-700"><ShieldOff className="h-4 w-4" /> Désactiver la 2FA</summary>
          <form className="space-y-3 border-t border-red-200 p-4" onSubmit={submit(disable)}>
            <div><label className="label">Mot de passe actuel</label><input name="current" type="password" required className="input" /></div>
            <div><label className="label">Code 2FA actuel</label><input name="code" inputMode="numeric" required className="input" placeholder="123456" /></div>
            <div className="flex items-center gap-3">
              <button className="btn-danger btn-sm" disabled={disablePending}>{disablePending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Désactiver</button>
              {disableState?.error && <span className="text-sm font-semibold text-red-600">{disableState.error}</span>}
            </div>
          </form>
        </details>
      </Panel>
    );
  }

  // --- Non activée : assistant d'activation ---
  return (
    <Panel title="Double authentification (2FA)" action={<Pill tone="gray">Désactivée</Pill>}>
      <p className="text-sm text-slate2">
        Ajoutez une seconde vérification à la connexion avec une application comme Google Authenticator ou Authy.
        Fortement recommandé.
      </p>

      {!setup?.qr ? (
        <form className="mt-4 space-y-3" onSubmit={submit(beginSetup)}>
          <div><label className="label">Mot de passe actuel</label><input name="current" type="password" required className="input" /></div>
          <div className="flex items-center gap-3">
            <button className="btn-primary btn-sm" disabled={beginPending}>{beginPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldPlus className="h-4 w-4" />} Activer la 2FA</button>
            {setup?.error && <span className="text-sm font-semibold text-red-600"><AlertCircle className="mr-1 inline h-4 w-4" />{setup.error}</span>}
          </div>
        </form>
      ) : (
        <div className="mt-4 space-y-4">
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>Scannez ce QR code avec votre application d&apos;authentification :
              <div className="mt-2"><img src={setup.qr} alt="QR code 2FA" className="rounded-xl border border-mist-200" width={180} height={180} /></div>
            </li>
            <li>Ou saisissez cette clé manuellement : <code className="mt-1 block break-all rounded bg-mist px-2 py-1 font-mono text-xs">{setup.secret}</code></li>
            <li>Entrez le code à 6 chiffres affiché pour confirmer :</li>
          </ol>
          <form className="space-y-3" onSubmit={submit(enable)}>
            <input name="code" inputMode="numeric" required className="input text-center text-lg tracking-[0.3em]" placeholder="123456" maxLength={6} />
            <div className="flex items-center gap-3">
              <button className="btn-primary btn-sm" disabled={enablePending}>{enablePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Confirmer l&apos;activation</button>
              {enableState?.error && <span className="text-sm font-semibold text-red-600">{enableState.error}</span>}
            </div>
          </form>
        </div>
      )}
    </Panel>
  );
}

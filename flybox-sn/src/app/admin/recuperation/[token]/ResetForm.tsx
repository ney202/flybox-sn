"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { consumeResetAction } from "../../actions/reset";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(consumeResetAction, null);

  if (state?.ok) {
    return (
      <div className="mt-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-6 w-6" /></span>
        <p className="mt-4 font-bold">Mot de passe réinitialisé</p>
        <p className="mt-1 text-sm text-slate2">Toutes les sessions ont été déconnectées. Connectez-vous avec votre nouveau mot de passe.</p>
        <Link href="/admin/connexion" className="btn-primary mt-6 w-full">Se connecter</Link>
      </div>
    );
  }

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="next" className="label">Nouveau mot de passe</label>
        <input id="next" name="next" type="password" autoComplete="new-password" required className="input" />
      </div>
      <div>
        <label htmlFor="confirm" className="label">Confirmer</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="input" />
      </div>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary w-full py-3.5" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Réinitialiser le mot de passe
      </button>
    </form>
  );
}

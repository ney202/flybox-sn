"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Loader2, LogIn, ShieldCheck, KeyRound } from "lucide-react";
import { loginAction, verifyTwoFactorAction } from "../actions/auth";

export function LoginForm() {
  const [step, setStep] = useState<"credentials" | "twofactor">("credentials");

  const [loginState, login, loginPending] = useActionState(async (prev: Parameters<typeof loginAction>[0], fd: FormData) => {
    const res = await loginAction(prev, fd);
    if (res?.ok === "2fa") {
      setStep("twofactor");
      return null;
    }
    return res;
  }, null);

  const [totpState, verify, totpPending] = useActionState(verifyTwoFactorAction, null);

  if (step === "twofactor") {
    return (
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => verify(fd));
        }}
      >
        <div className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          Saisissez le code à 6 chiffres de votre application d&apos;authentification.
        </div>
        <div>
          <label htmlFor="code" className="label">Code de vérification</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            placeholder="123456"
            className="input text-center text-lg tracking-[0.3em]"
            maxLength={20}
          />
          <p className="hint">Vous pouvez aussi saisir un code de récupération (format XXXX-XXXX-XXXX).</p>
        </div>
        {totpState?.error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">{totpState.error}</p>}
        <button className="btn-primary w-full py-3.5" disabled={totpPending}>
          {totpPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Vérifier
        </button>
      </form>
    );
  }

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => login(fd));
      }}
    >
      <div>
        <label htmlFor="identifier" className="label">Nom d&apos;utilisateur ou e-mail</label>
        <input id="identifier" name="identifier" type="text" autoComplete="username" required className="input" autoFocus />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      {loginState?.error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">{loginState.error}</p>}
      <button className="btn-primary w-full py-3.5" disabled={loginPending}>
        {loginPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} Se connecter
      </button>
      <p className="pt-2 text-center text-xs text-slate2">
        <Link href="/admin/recuperation" className="font-semibold text-deep hover:text-brand">Mot de passe oublié ?</Link>
      </p>
    </form>
  );
}

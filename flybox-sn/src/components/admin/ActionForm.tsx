"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import type { FormState } from "@/app/admin/actions/auth";

/** Formulaire générique relié à une Server Action, avec retour visuel. */
export function ActionForm({
  action, children, submitLabel = "Enregistrer", className, resetOnSuccess,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [version, setVersion] = useState(0);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    try {
      const res = await action(prev, fd);
      if (resetOnSuccess && res?.ok) setVersion((v) => v + 1);
      return res;
    } catch {
      return { error: "Le serveur ne répond pas (initialisation en cours ?). Réessayez." };
    }
  }, null);
  return (
    <form
      // onSubmit (et non action=) : React 19 viderait sinon tous les champs après
      // chaque envoi, y compris en cas d'erreur de validation.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className={className}
      key={version}
    >
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn-dark" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {submitLabel}
        </button>
        {state?.ok && <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700" role="status"><CheckCircle2 className="h-4 w-4" /> {state.ok}</p>}
        {state?.error && <p className="flex items-center gap-1.5 text-sm font-semibold text-red-600" role="alert"><AlertCircle className="h-4 w-4" /> {state.error}</p>}
      </div>
    </form>
  );
}

export function Field({ label, name, defaultValue, type = "text", hint, required, placeholder, maxLength, textarea, rows = 3 }: {
  label: string; name: string; defaultValue?: string | number | null; type?: string; hint?: string; required?: boolean; placeholder?: string; maxLength?: number; textarea?: boolean; rows?: number;
}) {
  const id = `f-${name}-${useId()}`;
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && " *"}</label>
      {textarea ? (
        <textarea id={id} name={name} defaultValue={defaultValue ?? ""} className="input" rows={rows} maxLength={maxLength} placeholder={placeholder} />
      ) : (
        <input id={id} name={name} type={type} defaultValue={defaultValue ?? ""} className="input" required={required} placeholder={placeholder} maxLength={maxLength} />
      )}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-[#FF7900]" />
      {label}
    </label>
  );
}

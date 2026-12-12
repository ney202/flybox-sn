"use client";

import { startTransition, useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, AtSign, User, Lock } from "lucide-react";
import { Panel } from "@/components/admin/ui";
import { changeUsernameAction, changeEmailAction, changePasswordAction, type ActionState } from "@/app/admin/actions/account";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

function Feedback({ state }: { state: ActionState }) {
  if (state?.ok) return <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700" role="status"><CheckCircle2 className="h-4 w-4" /> {state.ok}</p>;
  if (state?.error) return <p className="flex items-center gap-1.5 text-sm font-semibold text-red-600" role="alert"><AlertCircle className="h-4 w-4" /> {state.error}</p>;
  return null;
}

function SubForm({ action, title, icon, children }: { action: Action; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <details className="group rounded-xl border border-mist-200">
      <summary className="flex cursor-pointer list-none items-center gap-2 p-4 text-sm font-bold">
        {icon} {title}
        <span className="ml-auto text-xs font-semibold text-brand group-open:hidden">Modifier</span>
      </summary>
      <form
        className="space-y-3 border-t border-mist-200 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => run(fd));
        }}
      >
        {children}
        <div>
          <label className="label">Mot de passe actuel (confirmation)</label>
          <input name="current" type="password" autoComplete="current-password" required className="input" />
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-dark btn-sm" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Enregistrer</button>
          <Feedback state={state} />
        </div>
      </form>
    </details>
  );
}

export function CredentialsForms({ username, email }: { username: string | null; email: string }) {
  return (
    <Panel title="Identifiants de connexion">
      <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-slate2">Nom d&apos;utilisateur</dt><dd className="font-bold">{username ?? "—"}</dd></div>
        <div><dt className="text-slate2">Adresse e-mail</dt><dd className="font-bold break-all">{email}</dd></div>
      </dl>
      <div className="space-y-3">
        <SubForm action={changeUsernameAction} title="Modifier le nom d'utilisateur" icon={<User className="h-4 w-4 text-deep" />}>
          <div>
            <label className="label" htmlFor="new-username">Nouveau nom d&apos;utilisateur</label>
            <input id="new-username" name="username" defaultValue={username ?? ""} required className="input" placeholder="ex. patron" />
            <p className="hint">3 à 30 caractères : lettres, chiffres, point, tiret, underscore.</p>
          </div>
        </SubForm>

        <SubForm action={changeEmailAction} title="Modifier l'adresse e-mail" icon={<AtSign className="h-4 w-4 text-deep" />}>
          <div>
            <label className="label" htmlFor="new-email">Nouvelle adresse e-mail</label>
            <input id="new-email" name="email" type="email" defaultValue={email} required className="input" />
          </div>
        </SubForm>

        <SubForm action={changePasswordAction} title="Changer le mot de passe" icon={<Lock className="h-4 w-4 text-deep" />}>
          <div>
            <label className="label" htmlFor="new-pw">Nouveau mot de passe</label>
            <input id="new-pw" name="next" type="password" autoComplete="new-password" required className="input" />
            <p className="hint">Au moins 12 caractères, combinant plusieurs types (majuscules, minuscules, chiffres, symboles).</p>
          </div>
          <div>
            <label className="label" htmlFor="confirm-pw">Confirmer le nouveau mot de passe</label>
            <input id="confirm-pw" name="confirm" type="password" autoComplete="new-password" required className="input" />
          </div>
        </SubForm>
      </div>
    </Panel>
  );
}

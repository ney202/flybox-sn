import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Terminal } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Récupération du compte", robots: { index: false } };

/**
 * Récupération de compte. Par sécurité et en l'absence d'un service d'e-mail
 * configuré, la réinitialisation se fait via une commande serveur qui génère
 * un lien à usage unique (jeton haché, valable 1 h).
 */
export default function RecoveryPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-night px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo tone="light" /></div>
        <div className="rounded-3xl bg-white p-7 shadow-lift">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand"><KeyRound className="h-6 w-6" /></span>
          <h1 className="mt-4 text-xl font-extrabold">Mot de passe oublié</h1>
          <p className="mt-2 text-sm leading-6 text-slate2">
            Pour votre sécurité, la réinitialisation du mot de passe administrateur se fait depuis le serveur,
            à l&apos;aide d&apos;une commande qui génère un lien à usage unique (valable 1 heure).
          </p>
          <div className="mt-5 rounded-xl bg-night p-4 font-mono text-xs text-white">
            <p className="mb-2 flex items-center gap-2 text-white/60"><Terminal className="h-4 w-4" /> Sur le serveur :</p>
            <code>npm run admin:reset-password</code>
          </div>
          <p className="mt-4 text-sm text-slate2">
            La commande affiche un lien <code className="rounded bg-mist px-1">/admin/recuperation/&lt;jeton&gt;</code> ;
            ouvrez-le dans votre navigateur pour choisir un nouveau mot de passe.
          </p>
          <p className="mt-3 text-xs text-slate2">
            Vous avez perdu votre second facteur (2FA) ? Utilisez <code className="rounded bg-mist px-1">npm run admin:disable-2fa</code>
            puis reconfigurez-le après connexion.
          </p>
          <Link href="/admin/connexion" className="btn-outline mt-6 w-full">Retour à la connexion</Link>
        </div>
      </div>
    </div>
  );
}

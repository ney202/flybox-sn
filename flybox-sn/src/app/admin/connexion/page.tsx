import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage() {
  // Déjà connecté → tableau de bord. En cas d'erreur base, on affiche
  // simplement le formulaire (jamais de boucle de redirection).
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect("/admin");
  return (
    <div className="flex min-h-screen items-center justify-center bg-night px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo tone="light" /></div>
        <div className="rounded-3xl bg-white p-7 shadow-lift">
          <h1 className="text-xl font-extrabold">Espace administrateur</h1>
          <p className="mt-1 text-sm text-slate2">Connectez-vous pour gérer la boutique.</p>
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-white/50">Accès réservé à l&apos;équipe FLYBOX SN.</p>
      </div>
    </div>
  );
}

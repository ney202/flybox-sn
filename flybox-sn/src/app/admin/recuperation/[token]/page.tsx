import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { isResetTokenValid } from "@/lib/reset";
import { ResetForm } from "./ResetForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false, follow: false } };

export default async function ResetTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = await isResetTokenValid(token).catch(() => false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-night px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo tone="light" /></div>
        <div className="rounded-3xl bg-white p-7 shadow-lift">
          {valid ? (
            <>
              <h1 className="text-xl font-extrabold">Choisir un nouveau mot de passe</h1>
              <p className="mt-1 text-sm text-slate2">Au moins 12 caractères, combinant plusieurs types.</p>
              <ResetForm token={token} />
            </>
          ) : (
            <div className="text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-red-50 text-red-600"><AlertTriangle className="h-6 w-6" /></span>
              <h1 className="mt-4 text-lg font-extrabold">Lien invalide ou expiré</h1>
              <p className="mt-2 text-sm text-slate2">Ce lien de réinitialisation n&apos;est plus valable. Générez-en un nouveau.</p>
              <Link href="/admin/recuperation" className="btn-dark mt-6 w-full">Recommencer</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

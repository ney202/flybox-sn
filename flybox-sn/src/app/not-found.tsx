import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export const metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mist px-4 text-center">
      <Link href="/"><Logo /></Link>
      <p className="mt-10 text-7xl font-extrabold text-brand">404</p>
      <h1 className="mt-3 text-2xl font-extrabold">Cette page est introuvable</h1>
      <p className="mt-2 max-w-md text-sm text-slate2">Le lien est peut-être incorrect ou le produit n&apos;est plus disponible.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-dark">Retour à l&apos;accueil</Link>
        <Link href="/produits" className="btn-outline">Voir le catalogue</Link>
      </div>
    </div>
  );
}

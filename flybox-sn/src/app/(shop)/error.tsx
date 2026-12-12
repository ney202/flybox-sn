"use client";

import { useEffect } from "react";
import { RetryPanel } from "@/components/ui/RetryPanel";

export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Seul l'identifiant anonyme (digest) est visible côté navigateur.
    if (error.digest) console.warn("Erreur de chargement, réf.", error.digest);
  }, [error]);
  return <RetryPanel reset={reset} />;
}

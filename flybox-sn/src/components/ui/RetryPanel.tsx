"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";

/**
 * Affiché lorsqu'une page n'a pas pu charger ses données (base encore en
 * cours de réveil ou réseau instable).
 * - 1 nouvelle tentative AUTOMATIQUE après quelques secondes ;
 * - bouton « Réessayer » qui recharge uniquement les données du segment
 *   (router.refresh + reset), sans recharger toute la page ;
 * - aucun détail technique n'est affiché au visiteur.
 */
export function RetryPanel({ reset, autoRetry = true }: { reset: () => void; autoRetry?: boolean }) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const [countdown, setCountdown] = useState(autoRetry ? 6 : 0);
  const autoDone = useRef(false);

  const retry = () => {
    setRetrying(true);
    startTransition(() => {
      router.refresh();
      reset();
    });
    setTimeout(() => setRetrying(false), 4000);
  };

  useEffect(() => {
    if (!autoRetry || autoDone.current) return;
    if (countdown <= 0) {
      autoDone.current = true;
      retry();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, autoRetry]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center" role="alert">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-mist text-deep">
        <WifiOff className="h-8 w-8" strokeWidth={1.6} />
      </span>
      <h1 className="mt-6 text-2xl font-extrabold">Le serveur met un peu plus de temps que prévu</h1>
      <p className="mt-3 text-sm leading-6 text-slate2">
        Nos services redémarrent après une période d&apos;inactivité. Cela ne prend généralement que quelques secondes.
      </p>
      <button type="button" onClick={retry} disabled={retrying} className="btn-primary mt-8 min-w-44">
        <RefreshCw className={retrying ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        {retrying ? "Nouvelle tentative…" : "Réessayer"}
      </button>
      {autoRetry && !autoDone.current && countdown > 0 && (
        <p className="mt-4 text-xs text-slate2">Nouvelle tentative automatique dans {countdown} s</p>
      )}
    </div>
  );
}

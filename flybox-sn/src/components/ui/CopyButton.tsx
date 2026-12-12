"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch { /* presse-papiers indisponible */ }
      }}
      className="grid h-8 w-8 place-items-center rounded-lg text-slate2 hover:bg-mist hover:text-night"
      aria-label={done ? "Copié" : "Copier"}
      title="Copier"
    >
      {done ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

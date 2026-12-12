"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";

/** Suppression avec confirmation préalable obligatoire. */
export function DeleteButton({
  action, confirmText, redirectTo, label = "Supprimer", small = true,
}: {
  action: () => Promise<{ ok: boolean; error?: string } | void>;
  confirmText: string;
  redirectTo?: string;
  label?: string;
  small?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        className={`btn-danger ${small ? "btn-sm" : ""}`}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(confirmText)) return;
          start(async () => {
            const res = await action();
            if (res && !res.ok) return setError(res.error ?? "Suppression impossible");
            if (redirectTo) router.push(redirectTo);
            else router.refresh();
          });
        }}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {label}
      </button>
      {error && <span className="mt-1 text-xs font-semibold text-red-600">{error}</span>}
    </span>
  );
}

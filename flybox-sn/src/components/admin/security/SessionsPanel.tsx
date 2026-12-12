"use client";

import { useTransition } from "react";
import { Loader2, Monitor, LogOut } from "lucide-react";
import { Panel, Pill } from "@/components/admin/ui";
import { revokeSessionAction, revokeOtherSessionsAction } from "@/app/admin/actions/account";

type S = { id: string; ip: string | null; userAgent: string | null; createdAt: string; lastUsedAt: string };

function deviceLabel(ua: string | null): string {
  if (!ua) return "Appareil inconnu";
  const browser = /Edg/.test(ua) ? "Edge" : /Chrome/.test(ua) ? "Chrome" : /Firefox/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "Navigateur";
  const os = /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "";
  return `${browser}${os ? ` · ${os}` : ""}`;
}

export function SessionsPanel({ sessions, currentId }: { sessions: S[]; currentId: string | null }) {
  const [pending, start] = useTransition();
  const others = sessions.filter((s) => s.id !== currentId).length;

  return (
    <Panel
      title="Sessions actives"
      action={
        others > 0 ? (
          <button className="btn-outline btn-sm" disabled={pending} onClick={() => start(async () => { await revokeOtherSessionsAction(); })}>
            <LogOut className="h-4 w-4" /> Déconnecter les autres ({others})
          </button>
        ) : undefined
      }
    >
      <ul className="divide-y divide-mist-200 text-sm">
        {sessions.map((s) => {
          const current = s.id === currentId;
          return (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <Monitor className="h-5 w-5 shrink-0 text-deep" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{deviceLabel(s.userAgent)} {current && <Pill tone="green">Cet appareil</Pill>}</p>
                <p className="text-xs text-slate2">{s.ip ?? "IP inconnue"} · actif {s.lastUsedAt}</p>
              </div>
              {!current && (
                <button className="btn-ghost btn-sm text-red-600 hover:bg-red-50" disabled={pending} onClick={() => start(async () => { await revokeSessionAction(s.id); })}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Révoquer"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

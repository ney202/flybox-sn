import { requireAdmin, currentSessionId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dbRead } from "@/lib/db-retry";
import { formatDate } from "@/lib/format";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { CredentialsForms } from "@/components/admin/security/CredentialsForms";
import { TwoFactorPanel } from "@/components/admin/security/TwoFactorPanel";
import { SessionsPanel } from "@/components/admin/security/SessionsPanel";

export const metadata = { title: "Sécurité du compte" };

export default async function SecurityPage() {
  const me = await requireAdmin();
  const sid = await currentSessionId();

  const [user, sessions, recovery, logins] = await dbRead(
    () =>
      Promise.all([
        prisma.user.findUnique({
          where: { id: me.id },
          select: { username: true, email: true, name: true, twoFactorEnabled: true, twoFactorActivatedAt: true, lastLoginAt: true, passwordChangedAt: true },
        }),
        prisma.session.findMany({ where: { userId: me.id }, orderBy: { lastUsedAt: "desc" } }),
        prisma.recoveryCode.count({ where: { userId: me.id, usedAt: null } }),
        prisma.auditLog.findMany({
          where: { userId: me.id, action: { in: ["LOGIN", "PASSWORD_CHANGED", "2FA_ENABLED", "2FA_DISABLED", "USERNAME_CHANGED", "EMAIL_CHANGED"] } },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
      ]),
    { label: "sécurité compte" },
  );

  if (!user) return null;

  const ACTIONS: Record<string, string> = {
    LOGIN: "Connexion",
    PASSWORD_CHANGED: "Mot de passe modifié",
    "2FA_ENABLED": "2FA activée",
    "2FA_DISABLED": "2FA désactivée",
    USERNAME_CHANGED: "Nom d'utilisateur modifié",
    EMAIL_CHANGED: "E-mail modifié",
  };

  return (
    <>
      <PageHeader title="Sécurité du compte" description="Gérez vos identifiants, la double authentification et vos sessions." />

      <div className="grid gap-6 lg:grid-cols-2">
        <CredentialsForms username={user.username} email={user.email} />

        <TwoFactorPanel enabled={user.twoFactorEnabled} activatedAt={user.twoFactorActivatedAt ? formatDate(user.twoFactorActivatedAt) : null} recoveryRemaining={recovery} />

        <SessionsPanel
          currentId={sid}
          sessions={sessions.map((s) => ({
            id: s.id,
            ip: s.ipAddress,
            userAgent: s.userAgent,
            createdAt: formatDate(s.createdAt),
            lastUsedAt: formatDate(s.lastUsedAt),
          }))}
        />

        <Panel title="Activité récente du compte">
          {logins.length === 0 ? (
            <p className="text-sm text-slate2">Aucune activité enregistrée.</p>
          ) : (
            <ul className="divide-y divide-mist-200 text-sm">
              {logins.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="font-semibold">{ACTIONS[l.action] ?? l.action}</span>
                  <span className="text-right text-xs text-slate2">
                    {formatDate(l.createdAt)}
                    {l.ipAddress ? <span className="block">{l.ipAddress}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex flex-wrap gap-2 text-xs">
            <Pill tone="gray">Dernière connexion : {user.lastLoginAt ? formatDate(user.lastLoginAt) : "—"}</Pill>
            <Pill tone="gray">Mot de passe changé : {user.passwordChangedAt ? formatDate(user.passwordChangedAt) : "jamais"}</Pill>
          </p>
        </Panel>
      </div>
    </>
  );
}

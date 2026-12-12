import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-mist-300 bg-mist/60 px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-deep shadow-card">
        <Icon className="h-7 w-7" strokeWidth={1.6} />
      </span>
      <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
      {text && <p className="mt-2 max-w-md text-sm leading-6 text-slate2">{text}</p>}
      {action && (
        <Link href={action.href} className="btn-dark mt-6">
          {action.label}
        </Link>
      )}
    </div>
  );
}

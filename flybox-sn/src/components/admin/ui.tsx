import { cn } from "@/lib/format";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate2">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES: Record<string, string> = {
  gray: "bg-mist text-slate2",
  green: "bg-emerald-50 text-emerald-700",
  orange: "bg-brand-50 text-brand-700",
  blue: "bg-sky-50 text-sky-700",
  red: "bg-red-50 text-red-700",
  night: "bg-night text-white",
};

export function Pill({ tone = "gray", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={cn("badge normal-case tracking-normal", TONES[tone])}>{children}</span>;
}

export const orderStatusTone = (s: string): keyof typeof TONES =>
  ({ PENDING: "orange", CONFIRMED: "blue", PREPARING: "blue", SHIPPED: "night", DELIVERED: "green", CANCELLED: "red" })[s] as keyof typeof TONES ?? "gray";

export const paymentStatusTone = (s: string): keyof typeof TONES =>
  ({ PENDING: "gray", TO_VERIFY: "orange", PAID: "green", FAILED: "red", REFUNDED: "blue" })[s] as keyof typeof TONES ?? "gray";

export function Panel({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("card p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-extrabold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

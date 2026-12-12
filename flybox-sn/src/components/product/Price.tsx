import { cn, discountPercent, formatXOF } from "@/lib/format";

export function Price({
  price,
  salePrice,
  size = "md",
  className,
}: {
  price: number;
  salePrice?: number | null;
  size?: "md" | "lg";
  className?: string;
}) {
  const pct = discountPercent(price, salePrice);
  const big = size === "lg";
  if (!pct) {
    return <p className={cn("font-extrabold text-night", big ? "text-3xl" : "text-lg", className)}>{formatXOF(price)}</p>;
  }
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2.5 gap-y-1", className)}>
      <p className={cn("font-extrabold text-brand", big ? "text-3xl" : "text-lg")}>
        <span className="sr-only">Prix promotionnel : </span>
        {formatXOF(salePrice!)}
      </p>
      <p className={cn("text-slate2 line-through", big ? "text-lg" : "text-sm")}>
        <span className="sr-only">Prix normal : </span>
        {formatXOF(price)}
      </p>
      {big && <span className="badge bg-brand-50 text-brand-700">-{pct}%</span>}
    </div>
  );
}

export function AvailabilityBadge({ availability }: { availability: string }) {
  const map: Record<string, [string, string]> = {
    IN_STOCK: ["En stock", "bg-emerald-50 text-emerald-700"],
    ON_ORDER: ["Sur commande", "bg-sky-50 text-sky-700"],
    OUT_OF_STOCK: ["Rupture", "bg-mist text-slate2"],
  };
  const [label, cls] = map[availability] ?? map.IN_STOCK;
  return (
    <span className={cn("badge normal-case tracking-normal", cls)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

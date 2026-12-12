import { ProductGridSkeleton } from "@/components/product/ProductGridSkeleton";

export default function Loading() {
  return (
    <div className="container-x py-8 sm:py-10">
      <div className="h-3 w-40 animate-pulse rounded bg-mist" />
      <div className="mt-3 h-9 w-64 animate-pulse rounded bg-mist" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-4 lg:block">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-mist" />
          ))}
        </div>
        <ProductGridSkeleton />
      </div>
    </div>
  );
}

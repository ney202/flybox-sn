/** Squelette de chargement du catalogue (perçu comme plus rapide qu'un spinner). */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-mist-200 bg-white">
          <div className="aspect-square animate-pulse bg-mist" />
          <div className="space-y-2 p-4">
            <div className="h-2.5 w-1/3 animate-pulse rounded bg-mist" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-mist" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-mist-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

import { LogoMark } from "@/components/brand/Logo";

/**
 * État de chargement affiché pendant qu'une page attend ses données.
 * Le message « Initialisation du serveur… » n'apparaît qu'après ~2 s
 * (animation CSS retardée) : invisible lors d'un chargement normal,
 * visible uniquement pendant un réveil de la base Neon.
 */
export function ServerWaking({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "flex flex-col items-center py-16" : "flex min-h-[55vh] flex-col items-center justify-center py-20"}
      role="status"
      aria-live="polite"
    >
      <div className="relative grid h-20 w-20 place-items-center">
        <span className="absolute inset-0 rounded-3xl border-2 border-mist-200" />
        <span className="absolute inset-0 animate-spin rounded-3xl border-2 border-transparent border-t-brand [animation-duration:1.1s]" />
        <LogoMark className="h-11 w-11" />
      </div>
      <span className="sr-only">Chargement…</span>
      <div className="mt-6 flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 w-1.5 animate-wave rounded-full bg-brand" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </div>
      <p className="mt-4 animate-fade-in-late text-sm font-semibold text-slate2">Initialisation du serveur, veuillez patienter...</p>
    </div>
  );
}

import Image from "next/image";
import { Router } from "lucide-react";
import { cn } from "@/lib/format";

/**
 * Image produit : optimisée par next/image pour Cloudinary ; affichage simple
 * pour les autres hôtes (URL saisie manuellement par l'admin).
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={cn("grid h-full w-full place-items-center bg-mist text-mist-300", className)} aria-label="Pas de photo">
        <Router className="h-12 w-12" strokeWidth={1.4} />
      </div>
    );
  }
  const optimized = src.startsWith("https://res.cloudinary.com/");
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={!optimized}
      className={cn("object-contain", className)}
    />
  );
}

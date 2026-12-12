"use client";

import Image from "next/image";
import { Router } from "lucide-react";
import { cn } from "@/lib/format";

export function ProductImageClient({
  src,
  alt,
  sizes = "(min-width:1024px) 600px, 100vw",
  priority,
  className,
}: {
  src?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <div className="grid h-full w-full place-items-center text-mist-300">
        <Router className="h-16 w-16" strokeWidth={1.3} />
      </div>
    );
  }
  return (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority}
      unoptimized={!src.startsWith("https://res.cloudinary.com/")} className={cn("object-contain", className)} />
  );
}

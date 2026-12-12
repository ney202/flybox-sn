"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductImageClient } from "./ProductImageClient";

export function ProductGallery({ images, discount }: { images: { url: string; alt: string }[]; discount: number }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const count = images.length;
  const go = (i: number) => setIndex((i + count) % count);
  const current = images[index];

  return (
    <div>
      <div
        className="relative aspect-square overflow-hidden rounded-3xl border border-mist-200 bg-mist"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || count < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        <ProductImageClient key={current?.url ?? "none"} src={current?.url} alt={current?.alt ?? ""} priority className="p-6 animate-fade-in" />
        {discount > 0 && <span className="badge absolute left-4 top-4 bg-brand px-3 py-1.5 text-xs text-white">-{discount}%</span>}
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} aria-label="Photo précédente"
              className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-night shadow-card hover:bg-white">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Photo suivante"
              className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-night shadow-card hover:bg-white">
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-night/80 px-2.5 py-1 text-xs font-bold text-white">{index + 1} / {count}</span>
          </>
        )}
      </div>
      {count > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((img, i) => (
            <li key={img.url + i}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Afficher la photo ${i + 1}`}
                aria-current={i === index}
                className={`relative block aspect-square w-full overflow-hidden rounded-xl border-2 bg-mist transition ${i === index ? "border-brand" : "border-transparent hover:border-mist-300"}`}
              >
                <ProductImageClient src={img.url} alt="" sizes="96px" className="p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { parseVideoUrl } from "@/lib/video";

/**
 * Lecteur vidéo léger : rien n'est chargé tant que le visiteur ne clique pas
 * (économie de données mobiles). YouTube en mode « nocookie », Vimeo en
 * mode « dnt », fichiers envoyés lus nativement avec contrôles mobiles.
 */
export function VideoPlayer({ source, url, posterUrl, title }: { source: string; url: string; posterUrl?: string | null; title: string }) {
  const [playing, setPlaying] = useState(false);
  const parsed = parseVideoUrl(url);

  if (source === "UPLOAD") {
    return (
      <div className="overflow-hidden rounded-2xl bg-night">
        <video controls playsInline preload="metadata" poster={posterUrl ?? undefined} className="aspect-video w-full" aria-label={title}>
          <source src={url} />
          Votre navigateur ne peut pas lire cette vidéo.
        </video>
      </div>
    );
  }

  const embed =
    parsed?.source === "YOUTUBE"
      ? `https://www.youtube-nocookie.com/embed/${parsed.id}?autoplay=1&rel=0&playsinline=1`
      : parsed?.source === "VIMEO"
        ? `https://player.vimeo.com/video/${parsed.id}?autoplay=1&dnt=1&playsinline=1`
        : null;
  if (!embed) return null;
  const thumb = posterUrl || (parsed?.source === "YOUTUBE" ? `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg` : null);

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-night">
      {playing ? (
        <iframe
          src={embed}
          title={title}
          className="absolute inset-0 h-full w-full"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 grid place-items-center" aria-label={`Lire la vidéo : ${title}`}>
          {thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" loading="lazy" />
          )}
          <span className="relative grid h-16 w-16 place-items-center rounded-full bg-brand text-white shadow-lift transition group-hover:scale-110">
            <Play className="ml-1 h-7 w-7" fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}

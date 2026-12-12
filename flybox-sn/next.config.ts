import type { NextConfig } from "next";

/**
 * Politique de sécurité du contenu (CSP) ajustée à l'application :
 * - images : self + data/blob + Cloudinary (médias) + vignettes YouTube ;
 * - lecteurs vidéo embarqués : YouTube (nocookie) et Vimeo uniquement ;
 * - 'unsafe-inline' est limité aux styles (Tailwind) et aux scripts injectés
 *   par Next ; tout le reste est verrouillé sur 'self'. frame-ancestors 'none'
 *   bloque le clickjacking, object-src 'none' les plugins, base-uri 'self'.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://i.ytimg.com https://i.vimeocdn.com",
  "media-src 'self' https://res.cloudinary.com blob:",
  "style-src 'self' 'unsafe-inline'",
  // 'unsafe-eval' est requis UNIQUEMENT par le rechargement à chaud de
  // `next dev` ; il est automatiquement retiré en production.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""}`,
  "font-src 'self' data:",
  "connect-src 'self' https://api.cloudinary.com",
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  // HSTS : n'a d'effet qu'en HTTPS (production). Sans danger en local (HTTP).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Le client Prisma 7 + driver pg doivent rester côté Node (non bundlés).
  serverExternalPackages: ["pg", "@prisma/adapter-pg"],
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;

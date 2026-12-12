import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FLYBOX SN — Internet, Wi-Fi et technologie",
    short_name: "FLYBOX SN",
    description:
      "Boutique spécialisée en Flybox, routeurs 4G/5G, solutions Wi-Fi, box TV Android et équipements technologiques au Sénégal.",
    start_url: "/",
    display: "standalone",
    background_color: "#101C2C",
    theme_color: "#101C2C",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

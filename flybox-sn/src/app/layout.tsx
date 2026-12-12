import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import { CartProvider } from "@/components/cart/CartProvider";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FLYBOX SN — Routeurs 4G/5G, Wi-Fi et technologie au Sénégal",
    template: "%s | FLYBOX SN",
  },
  description:
    "FLYBOX SN : boutique spécialisée en Flybox, routeurs 4G et 5G, solutions Wi-Fi, box TV Android et équipements technologiques. Livraison au Sénégal, paiement Wave, Orange Money ou à la livraison.",
  applicationName: "FLYBOX SN",
  openGraph: {
    type: "website",
    locale: "fr_SN",
    siteName: "FLYBOX SN",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#101C2C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}

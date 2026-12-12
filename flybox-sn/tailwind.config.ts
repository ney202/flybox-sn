import type { Config } from "tailwindcss";

// Palette officielle FLYBOX SN
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: { DEFAULT: "#101C2C", 900: "#0A1320", 800: "#101C2C", 700: "#172B46", 600: "#21395C" },
        deep: { DEFAULT: "#172B46" },
        brand: { DEFAULT: "#FF7900", 50: "#FFF4EA", 100: "#FFE6CF", 500: "#FF7900", 600: "#E86D00", 700: "#C25B00" },
        mist: { DEFAULT: "#F5F6F8", 200: "#E9EBEF", 300: "#D9DDE3" },
        slate2: { DEFAULT: "#737B87" },
      },
      fontFamily: {
        sans: ['"Manrope Variable"', "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,28,44,0.04), 0 4px 16px rgba(16,28,44,0.06)",
        lift: "0 2px 4px rgba(16,28,44,0.06), 0 12px 32px rgba(16,28,44,0.10)",
      },
      borderRadius: { xl2: "1.125rem" },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "wave": { "0%,100%": { opacity: "0.35" }, "50%": { opacity: "1" } },
      },
      animation: {
        "fade-in": "fade-in .4s ease-out both",
        "fade-in-late": "fade-in .5s ease-out 1.8s both",
        wave: "wave 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

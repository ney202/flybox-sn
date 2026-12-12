import { cn } from "@/lib/format";

/**
 * Logo FLYBOX SN : un boîtier (la « box ») stylisé en F, surmonté d'ondes
 * Wi-Fi orange qui s'envolent (« fly »). Identité technologique et épurée.
 */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const box = tone === "dark" ? "#101C2C" : "#FFFFFF";
  const f = tone === "dark" ? "#FFFFFF" : "#101C2C";
  return (
    <svg viewBox="0 0 48 48" className={cn("h-10 w-10 shrink-0", className)} aria-hidden="true">
      <rect x="2" y="8" width="38" height="38" rx="10" fill={box} />
      <path d="M13 37V17.5c0-.83.67-1.5 1.5-1.5H28" stroke={f} strokeWidth="4.2" strokeLinecap="round" fill="none" />
      <path d="M13 27h10.5" stroke={f} strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="31" cy="34" r="3" fill="#FF7900" />
      <path d="M33.5 9.5a10 10 0 0 1 5 5" stroke="#FF7900" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <path d="M34.5 2.8a16.5 16.5 0 0 1 10.7 10.7" stroke="#FF7900" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className, tone = "dark", name = "FLYBOX SN" }: { className?: string; tone?: "dark" | "light"; name?: string }) {
  const [main, ...rest] = name.split(" ");
  const suffix = rest.join(" ");
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark tone={tone} />
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className={cn("text-[1.35rem] font-extrabold tracking-[-0.03em]", tone === "dark" ? "text-night" : "text-white")}>
          {main}
        </span>
        {suffix && (
          <span className="rounded-md bg-brand px-1.5 py-0.5 text-[0.7rem] font-extrabold tracking-wider text-white">{suffix}</span>
        )}
      </span>
    </span>
  );
}

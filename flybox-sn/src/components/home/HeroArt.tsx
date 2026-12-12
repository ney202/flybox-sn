/** Illustration originale : routeur 4G/5G et ondes Wi-Fi (SVG, aucune image externe). */
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 440" className={className} role="img" aria-label="Illustration d'un routeur Wi-Fi émettant un signal">
      <defs>
        <linearGradient id="body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E6EAF0" />
        </linearGradient>
        <linearGradient id="glow" x1="0" x2="1">
          <stop offset="0" stopColor="#FF7900" stopOpacity="0" />
          <stop offset=".5" stopColor="#FF7900" stopOpacity=".55" />
          <stop offset="1" stopColor="#FF7900" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* ondes */}
      <g fill="none" stroke="#FF7900" strokeLinecap="round">
        <path d="M190 120a100 100 0 0 1 140 0" strokeWidth="10" opacity=".95" />
        <path d="M150 82a160 160 0 0 1 220 0" strokeWidth="10" opacity=".55" />
        <path d="M110 44a220 220 0 0 1 300 0" strokeWidth="10" opacity=".25" />
      </g>
      <circle cx="260" cy="150" r="12" fill="#FF7900" />
      {/* antennes */}
      <rect x="150" y="170" width="14" height="110" rx="7" fill="#21395C" transform="rotate(-12 157 280)" />
      <rect x="356" y="170" width="14" height="110" rx="7" fill="#21395C" transform="rotate(12 363 280)" />
      {/* corps */}
      <rect x="110" y="250" width="300" height="110" rx="26" fill="url(#body)" />
      <rect x="110" y="250" width="300" height="110" rx="26" fill="none" stroke="#D9DDE3" strokeWidth="2" />
      <rect x="140" y="300" width="240" height="4" rx="2" fill="url(#glow)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={170 + i * 22} cy="328" r="5" fill={i < 4 ? "#FF7900" : "#D9DDE3"} />
      ))}
      <rect x="318" y="320" width="56" height="16" rx="8" fill="#172B46" />
      <text x="346" y="332" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="inherit">5G</text>
      {/* socle */}
      <ellipse cx="260" cy="392" rx="170" ry="14" fill="#000" opacity=".25" />
    </svg>
  );
}

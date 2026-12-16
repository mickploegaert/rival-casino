// Mines art: a faceted emerald and a lit bomb, with highlights, readable at tile size.
export const Gem = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <defs><linearGradient id="gem-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8affc8" /><stop offset="1" stopColor="#0d9a5f" /></linearGradient></defs>
    <path fill="url(#gem-a)" d="M14 6h20l10 12-20 25L4 18z" />
    <path fill="#fff" opacity=".45" d="M14 6h20l-10 12zM4 18h40L24 43z" />
    <path fill="#0a6b42" opacity=".35" d="M24 18l20 0-20 25z" />
    <path d="M17 10l4 6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />
  </svg>
);
export const Mine = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <defs><radialGradient id="mine-a" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ff9aa2" /><stop offset="1" stopColor="#a3122a" /></radialGradient></defs>
    <circle cx="22" cy="28" r="15" fill="url(#mine-a)" />
    <rect x="26" y="9" width="8" height="7" rx="2" fill="#3a2a40" transform="rotate(35 30 12)" />
    <path d="M33 9c2-4 6-4 8-2" stroke="#ffb347" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <circle cx="42" cy="6" r="3" fill="#ffe08a" />
    <circle cx="16" cy="22" r="4" fill="#fff" opacity=".55" />
  </svg>
);

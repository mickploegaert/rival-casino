// Slot symbols, drawn on a 100×100 grid. Light comes from the top left on every symbol.
const G = (id: string, a: string, b: string, x2 = '0', y2 = '1') => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
);
const R = (id: string, a: string, b: string) => (
  <radialGradient id={id} cx=".35" cy=".3" r=".75"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>
);
const shine = <ellipse cx="36" cy="28" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 36 28)" />;

function gem(id: string, a: string, b: string, outer: string, inner: string) {
  return (
    <>
      <defs>{G(`g-${id}`, a, b, '1', '1')}{G(`gi-${id}`, '#fff', a, '1', '1')}</defs>
      <polygon points={outer} fill={`url(#g-${id})`} stroke={b} strokeWidth="2" />
      <polygon points={inner} fill={`url(#gi-${id})`} opacity=".55" />
      <polyline points={outer} fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1.5" />
      {shine}
    </>
  );
}

function rune(id: string, color: string, glyph: string) {
  return (
    <>
      <defs>{G(`r-${id}`, '#4a4560', '#1c1928')}</defs>
      <rect x="12" y="10" width="76" height="80" rx="16" fill={`url(#r-${id})`} stroke="#5d5775" strokeWidth="2" />
      <rect x="18" y="16" width="64" height="68" rx="12" fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="2" />
      <path d={glyph} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
    </>
  );
}

const ART: Record<string, React.ReactNode> = {
  amethyst: gem('am', '#c79bff', '#5b2fd0', '50,8 86,30 86,70 50,92 14,70 14,30', '50,28 68,39 68,61 50,72 32,61 32,39'),
  sapphire: gem('sa', '#8fbcff', '#1f3fbf', '34,10 66,10 90,34 90,66 66,90 34,90 10,66 10,34', '40,30 60,30 70,40 70,60 60,70 40,70 30,60 30,40'),
  emerald: gem('em', '#7ff5bd', '#0d8a55', '24,14 76,14 88,26 88,74 76,86 24,86 12,74 12,26', '32,30 68,30 72,34 72,66 68,70 32,70 28,66 28,34'),
  topaz: gem('to', '#ffd590', '#d9741c', '50,8 74,40 80,62 66,86 34,86 20,62 26,40', '50,32 62,48 64,62 56,74 44,74 36,62 38,48'),
  shield: (
    <>
      <defs>{G('sh', '#e7e3f5', '#6d6888')}{G('sh2', '#9565FF', '#4a2aa8')}</defs>
      <path d="M50 6 L88 18 V46 C88 72 70 86 50 95 C30 86 12 72 12 46 V18 Z" fill="url(#sh)" stroke="#3b3650" strokeWidth="2.5" />
      <path d="M50 16 L78 25 V46 C78 66 65 77 50 84 C35 77 22 66 22 46 V25 Z" fill="url(#sh2)" />
      <path d="M36 40 L50 52 L64 40 M36 56 L50 68 L64 56" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" opacity=".9" />
    </>
  ),
  goblet: (
    <>
      <defs>{G('go', '#ffe9a6', '#c4851c')}</defs>
      <path d="M22 12 H78 C78 40 66 54 50 56 C34 54 22 40 22 12 Z" fill="url(#go)" stroke="#8a5a10" strokeWidth="2" />
      <rect x="45" y="55" width="10" height="20" fill="url(#go)" stroke="#8a5a10" strokeWidth="2" />
      <path d="M28 88 C30 76 70 76 72 88 Z" fill="url(#go)" stroke="#8a5a10" strokeWidth="2" />
      <circle cx="50" cy="32" r="8" fill="#9565FF" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <path d="M28 18 C30 30 34 38 40 44" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".45" fill="none" />
    </>
  ),
  blade: (
    <>
      <defs>{G('bl', '#ffffff', '#8f8aa8', '1', '1')}{G('bh', '#ffe08a', '#b77a16')}</defs>
      <path d="M80 8 L90 10 L88 20 L40 66 L32 58 Z" fill="url(#bl)" stroke="#4b4660" strokeWidth="2" />
      <path d="M86 12 L38 60" stroke="#fff" strokeWidth="2" opacity=".7" />
      <path d="M22 50 L32 46 L52 66 L48 76 Z" fill="url(#bh)" stroke="#7a4f0c" strokeWidth="2" />
      <path d="M38 66 L20 84" stroke="#3d2a5c" strokeWidth="9" strokeLinecap="round" />
      <circle cx="16" cy="88" r="7" fill="url(#bh)" stroke="#7a4f0c" strokeWidth="2" />
    </>
  ),
  crown: (
    <>
      <defs>{G('cr', '#ffe9a6', '#c4851c')}</defs>
      <path d="M12 34 L30 52 L50 20 L70 52 L88 34 L80 78 H20 Z" fill="url(#cr)" stroke="#8a5a10" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="20" y="74" width="60" height="12" rx="3" fill="url(#cr)" stroke="#8a5a10" strokeWidth="2" />
      <circle cx="50" cy="56" r="7" fill="#9565FF" /><circle cx="32" cy="64" r="5" fill="#4fa3ff" /><circle cx="68" cy="64" r="5" fill="#4fa3ff" />
      <circle cx="12" cy="34" r="5" fill="#ffe9a6" /><circle cx="50" cy="20" r="5" fill="#ffe9a6" /><circle cx="88" cy="34" r="5" fill="#ffe9a6" />
    </>
  ),
  orb: (
    <>
      <defs>{R('or', '#f2e8ff', '#6540D9')}</defs>
      <circle cx="50" cy="50" r="40" fill="url(#or)" style={{ filter: 'drop-shadow(0 0 10px #9565FF)' }} />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
      {shine}
    </>
  ),
  'rune-a': rune('a', '#5ef0d0', 'M50 26 A24 24 0 1 1 49.9 26 M50 38 V62'),
  'rune-b': rune('b', '#7fb0ff', 'M50 26 L74 70 H26 Z'),
  'rune-c': rune('c', '#ff7fd0', 'M50 24 L74 50 L50 76 L26 50 Z M50 40 V60'),
  'rune-d': rune('d', '#ffc56b', 'M30 28 H70 M50 28 V74 M32 52 H68'),
  wild: (
    <>
      <defs>{G('wi', '#7b4dff', '#2a1670')}</defs>
      <rect x="6" y="6" width="88" height="88" rx="18" fill="url(#wi)" stroke="#C4AEFF" strokeWidth="3" />
      <image href="/brand/rival-emblem.png" x="14" y="10" width="72" height="56" preserveAspectRatio="xMidYMid meet" />
      <text x="50" y="86" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff" fontFamily="Space Grotesk, sans-serif" letterSpacing="1">WILD</text>
    </>
  ),
  portal: (
    <>
      <defs>{R('po', '#7ff5ff', '#3b1a9c')}</defs>
      <circle cx="50" cy="50" r="42" fill="url(#po)" />
      {[34, 26, 18, 10].map((r, i) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeOpacity={0.2 + i * 0.15} strokeWidth="3" strokeDasharray={`${r * 2} ${r}`} transform={`rotate(${i * 40} 50 50)`} />)}
      <text x="50" y="57" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Space Grotesk, sans-serif">FREE</text>
    </>
  ),
  cherry: (
    <>
      <defs>{R('ch', '#ff8a9a', '#b0102c')}</defs>
      <path d="M36 62 C40 40 52 24 70 14 M66 60 C64 42 66 28 70 14" stroke="#2f8a3a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M70 14 C80 10 90 16 88 24 C80 26 72 22 70 14 Z" fill="#43b052" />
      <circle cx="34" cy="68" r="18" fill="url(#ch)" /><circle cx="66" cy="66" r="18" fill="url(#ch)" />
      <circle cx="28" cy="62" r="4" fill="#fff" opacity=".6" /><circle cx="60" cy="60" r="4" fill="#fff" opacity=".6" />
    </>
  ),
  lemon: (
    <>
      <defs>{R('le', '#fff6a8', '#e0b400')}</defs>
      <ellipse cx="50" cy="52" rx="36" ry="28" fill="url(#le)" stroke="#b38f00" strokeWidth="2" transform="rotate(-20 50 52)" />
      <path d="M82 36 L90 30 M18 68 L11 74" stroke="#b38f00" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="38" cy="42" rx="9" ry="4" fill="#fff" opacity=".55" transform="rotate(-20 38 42)" />
    </>
  ),
  plum: (
    <>
      <defs>{R('pl', '#c58bff', '#4a1a8c')}</defs>
      <circle cx="50" cy="56" r="34" fill="url(#pl)" />
      <path d="M50 24 C48 40 50 70 52 88" stroke="#2b0f55" strokeWidth="2" opacity=".5" fill="none" />
      <path d="M50 24 C52 14 58 10 64 8" stroke="#5a3b1c" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M56 16 C66 8 80 12 80 20 C70 24 60 22 56 16 Z" fill="#43b052" />
      <ellipse cx="38" cy="42" rx="8" ry="5" fill="#fff" opacity=".4" />
    </>
  ),
  bell: (
    <>
      <defs>{G('be', '#ffe9a6', '#c4851c', '1', '1')}</defs>
      <path d="M50 12 C30 12 24 32 24 50 C24 64 18 70 12 76 H88 C82 70 76 64 76 50 C76 32 70 12 50 12 Z" fill="url(#be)" stroke="#8a5a10" strokeWidth="2.5" />
      <circle cx="50" cy="84" r="8" fill="#c4851c" stroke="#8a5a10" strokeWidth="2" />
      <circle cx="50" cy="10" r="5" fill="#c4851c" />
      <path d="M34 28 C30 38 30 48 30 56" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" fill="none" />
    </>
  ),
  bar: (
    <>
      <defs>{G('ba', '#3b3550', '#121019')}</defs>
      <rect x="8" y="28" width="84" height="44" rx="8" fill="url(#ba)" stroke="#C4AEFF" strokeWidth="3" />
      <text x="50" y="62" textAnchor="middle" fontSize="30" fontWeight="900" fill="#fff" fontFamily="Space Grotesk, sans-serif" letterSpacing="2">BAR</text>
    </>
  ),
  seven: (
    <>
      <defs>{G('se', '#ff8ad8', '#c21875')}</defs>
      <text x="50" y="84" textAnchor="middle" fontSize="88" fontWeight="900" fill="url(#se)" stroke="#fff" strokeWidth="3" fontFamily="Space Grotesk, sans-serif" style={{ filter: 'drop-shadow(0 0 8px #ff4fb8)' }}>7</text>
    </>
  ),
};

export function SlotSymbol({ id, value }: { id: string; value?: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-label={value ? `orb ${value}×` : id} role="img">
      {ART[id]}
      {value ? <text x="50" y="60" textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff" fontFamily="Space Grotesk, sans-serif" stroke="#2a1670" strokeWidth="1.5">{value}×</text> : null}
    </svg>
  );
}


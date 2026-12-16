/** Towers pieces: a treasure chest behind a safe door, a cursed skull behind a trap. Animated in CSS (.tw-chest / .tw-skull). */
export function Chest({ open = true }: { open?: boolean }) {
  return (
    <svg className={`tw-chest ${open ? 'open' : ''}`} viewBox="0 0 64 56" aria-hidden="true">
      <defs>
        <linearGradient id="tw-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8642e" /><stop offset="1" stopColor="#5e3214" /></linearGradient>
        <linearGradient id="tw-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1a8" /><stop offset=".45" stopColor="#f5c542" /><stop offset="1" stopColor="#b07a12" /></linearGradient>
        <radialGradient id="tw-glow" cx="50%" cy="60%" r="60%"><stop offset="0" stopColor="#ffe9a0" stopOpacity=".95" /><stop offset="1" stopColor="#ffb547" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse className="tw-shine" cx="32" cy="26" rx="26" ry="16" fill="url(#tw-glow)" />
      <g className="tw-coins">
        {[[22, 24], [32, 20], [42, 24], [27, 18], [37, 16]].map(([cx, cy], i) => (
          <g key={i} style={{ '--i': i } as React.CSSProperties}>
            <circle cx={cx} cy={cy} r="4.6" fill="url(#tw-gold)" stroke="#9a6a10" strokeWidth=".8" />
            <path d={`M${cx - 1.4} ${cy - 2} h2.8 M${cx} ${cy - 2.4} v4.8`} stroke="#9a6a10" strokeWidth=".9" />
          </g>
        ))}
      </g>
      <rect x="8" y="27" width="48" height="25" rx="3" fill="url(#tw-wood)" />
      <path d="M8 34 H56 M8 44 H56" stroke="#4a2810" strokeWidth="1" opacity=".5" />
      <rect x="8" y="27" width="48" height="25" rx="3" fill="none" stroke="url(#tw-gold)" strokeWidth="2.4" />
      <rect x="17" y="27" width="4" height="25" fill="url(#tw-gold)" /><rect x="43" y="27" width="4" height="25" fill="url(#tw-gold)" />
      <rect x="28" y="30" width="8" height="9" rx="1.5" fill="url(#tw-gold)" stroke="#8a5a0c" strokeWidth=".8" /><circle cx="32" cy="34" r="1.4" fill="#4a2810" />
      <g className="tw-lid">
        <path d="M8 27 V20 Q8 9 32 9 Q56 9 56 20 V27 Z" fill="url(#tw-wood)" />
        <path d="M8 27 V20 Q8 9 32 9 Q56 9 56 20 V27 Z" fill="none" stroke="url(#tw-gold)" strokeWidth="2.4" />
        <path d="M17 27 V12 M21 27 V11 M43 27 V11 M47 27 V12" stroke="url(#tw-gold)" strokeWidth="2" />
        <path d="M14 14 Q32 7 50 14" stroke="#fff" strokeWidth="1.4" opacity=".35" fill="none" />
      </g>
    </svg>
  );
}

export function Skull() {
  return (
    <svg className="tw-skull" viewBox="0 0 64 60" aria-hidden="true">
      <defs>
        <radialGradient id="tw-bone" cx="40%" cy="30%" r="75%"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#e3dcef" /><stop offset="1" stopColor="#9c90b6" /></radialGradient>
        <radialGradient id="tw-eye" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#d6ff7a" /><stop offset=".45" stopColor="#3cff8a" /><stop offset="1" stopColor="#0b3a1e" /></radialGradient>
      </defs>
      <g className="tw-smoke" fill="#4dff9a">
        {[[14, 30, 7], [50, 28, 6], [32, 10, 8]].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} style={{ '--i': i } as React.CSSProperties} />)}
      </g>
      <path d="M12 28 Q10 6 32 5 Q54 6 52 28 Q52 36 46 39 L18 39 Q12 36 12 28 Z" fill="url(#tw-bone)" stroke="#5b4f78" strokeWidth="1.2" />
      <path d="M20 13 Q26 9 30 12" stroke="#fff" strokeWidth="2" opacity=".7" fill="none" strokeLinecap="round" />
      <ellipse className="tw-eye" cx="23.5" cy="25" rx="6.2" ry="6.8" fill="url(#tw-eye)" />
      <ellipse className="tw-eye" cx="40.5" cy="25" rx="6.2" ry="6.8" fill="url(#tw-eye)" />
      <path d="M32 31 L29 36 H35 Z" fill="#2b2240" />
      <g className="tw-jaw">
        <path d="M18 39 H46 Q46 49 32 50 Q18 49 18 39 Z" fill="url(#tw-bone)" stroke="#5b4f78" strokeWidth="1.2" />
        <path d="M23 39 V45 M28 39 V46 M32 39 V46.5 M36 39 V46 M41 39 V45" stroke="#5b4f78" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

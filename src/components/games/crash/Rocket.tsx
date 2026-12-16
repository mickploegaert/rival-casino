/** The Crash rocket, drawn side-on pointing right: shaded metal body, purple nose and fins, glass window, layered flame. */
export function Rocket({ thrust = 1 }: { thrust?: number }) {
  return (
    <svg className="rocket" viewBox="-60 0 220 64" aria-hidden="true" style={{ '--thrust': thrust } as React.CSSProperties}>
      <defs>
        <linearGradient id="rk-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".3" stopColor="#f1edfb" /><stop offset=".62" stopColor="#bdb4d6" /><stop offset=".9" stopColor="#6f6690" /><stop offset="1" stopColor="#4b4468" />
        </linearGradient>
        <linearGradient id="rk-purple" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d2b8ff" /><stop offset=".35" stopColor="#9b6bff" /><stop offset=".8" stopColor="#5b2fd0" /><stop offset="1" stopColor="#3a1a8f" />
        </linearGradient>
        <linearGradient id="rk-nozzle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d86a6" /><stop offset=".5" stopColor="#4a4462" /><stop offset="1" stopColor="#25203a" />
        </linearGradient>
        <radialGradient id="rk-glass" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#c9f3ff" /><stop offset=".45" stopColor="#4aa8e8" /><stop offset="1" stopColor="#12305e" />
        </radialGradient>
        <radialGradient id="rk-flame-o" cx="100%" cy="50%" r="100%">
          <stop offset="0" stopColor="#fff3c4" /><stop offset=".25" stopColor="#ffb547" /><stop offset=".6" stopColor="#ff5d3a" /><stop offset="1" stopColor="#ff2d6f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rk-flame-i" cx="100%" cy="50%" r="100%">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#d9f4ff" /><stop offset="1" stopColor="#8fd3ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id="rk-body"><path d="M30 18 C70 9 110 9 128 18 C142 24 152 29 158 32 C152 35 142 40 128 46 C110 55 70 55 30 46 Z" /></clipPath>
      </defs>
      <g className="rk-flame">
        <path className="rk-fo" d="M24 23 C6 20 -24 28 -58 32 C-24 36 6 44 24 41 Z" fill="url(#rk-flame-o)" />
        <path className="rk-fi" d="M24 26.5 C12 26 -6 30 -26 32 C-6 34 12 38 24 37.5 Z" fill="url(#rk-flame-i)" />
      </g>
      <path d="M32 22 L17 17 Q13 32 17 47 L32 42 Z" fill="url(#rk-nozzle)" />
      <path d="M17 17 Q13 32 17 47" stroke="#c9c2df" strokeWidth="1.6" fill="none" opacity=".7" />
      <ellipse cx="16" cy="32" rx="2.4" ry="13" fill="#ffb547" opacity=".55" />
      <path d="M38 19 L18 1 Q16 0 20 0 C34 1 48 8 58 16 Z" fill="url(#rk-purple)" />
      <path d="M38 45 L18 63 Q16 64 20 64 C34 63 48 56 58 48 Z" fill="url(#rk-purple)" />
      <path d="M30 18 C70 9 110 9 128 18 C142 24 152 29 158 32 C152 35 142 40 128 46 C110 55 70 55 30 46 Z" fill="url(#rk-metal)" />
      <g clipPath="url(#rk-body)">
        <rect x="122" y="0" width="40" height="64" fill="url(#rk-purple)" />
        <rect x="119" y="0" width="3" height="64" fill="#3a1a8f" opacity=".5" />
        <rect x="56" y="0" width="7" height="64" fill="url(#rk-purple)" />
        <rect x="30" y="0" width="8" height="64" fill="url(#rk-nozzle)" opacity=".55" />
        <path d="M40 15 C80 8 110 10 140 22" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" strokeLinecap="round" />
        {[78, 108].map(cx => <circle key={cx} cx={cx} cy="45" r="1.2" fill="#6f6690" />)}
        <path d="M76 0 V64 M112 0 V64" stroke="#8c84a8" strokeWidth=".8" opacity=".55" />
        {[14, 22, 30, 38, 46].map(cy => <circle key={cy} cx="124.5" cy={cy + 2} r=".9" fill="#2a1270" opacity=".7" />)}
        <rect x="30" y="38" width="130" height="16" fill="#2a2048" opacity=".18" />
      </g>
      <path d="M46 36 L27 52 Q24 55 28 55 C40 53 52 46 58 41 Z" fill="url(#rk-purple)" stroke="#2a1270" strokeWidth=".8" />
      <path d="M46 37 L30 51" stroke="#e6d9ff" strokeWidth="1" opacity=".6" />
      <circle cx="96" cy="31" r="10" fill="#c9c2df" />
      <circle cx="96" cy="31" r="8.6" fill="#3a3358" />
      <circle cx="96" cy="31" r="7" fill="url(#rk-glass)" />
      <ellipse cx="93.5" cy="28" rx="2.8" ry="1.8" fill="#fff" opacity=".85" transform="rotate(-25 93.5 28)" />
    </svg>
  );
}

/** The burst where the rocket was when it crashes. */
export function Boom() {
  return (
    <div className="rk-boom" aria-hidden="true">
      <i className="rk-flash" />
      {Array.from({ length: 12 }, (_, k) => <i key={k} className="rk-bit" style={{ '--a': `${k * 30 + (k % 3) * 9}deg`, '--d': `${50 + (k % 4) * 18}px` } as React.CSSProperties} />)}
      <i className="rk-smoke" />
    </div>
  );
}

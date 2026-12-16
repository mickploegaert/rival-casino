/** The Crash rocket: a Blender render (public/games/3d/rocket.webp, pointing right) with the animated flame drawn behind it. */
export function Rocket({ thrust = 1 }: { thrust?: number }) {
  return (
    <svg className="rocket" viewBox="-60 -14 222 92" aria-hidden="true" style={{ '--thrust': thrust } as React.CSSProperties}>
      <defs>
        <radialGradient id="rk-flame-o" cx="100%" cy="50%" r="100%">
          <stop offset="0" stopColor="#fff3c4" /><stop offset=".25" stopColor="#ffb547" /><stop offset=".6" stopColor="#ff5d3a" /><stop offset="1" stopColor="#ff2d6f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rk-flame-i" cx="100%" cy="50%" r="100%">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#d9f4ff" /><stop offset="1" stopColor="#8fd3ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="rk-flame">
        <path className="rk-fo" d="M24 23 C6 20 -24 28 -58 32 C-24 36 6 44 24 41 Z" fill="url(#rk-flame-o)" />
        <path className="rk-fi" d="M24 26.5 C12 26 -6 30 -26 32 C-6 34 12 38 24 37.5 Z" fill="url(#rk-flame-i)" />
      </g>
      <image href="/games/3d/rocket.webp" x="12" y="-14" width="150" height="91" />
    </svg>
  );
}

/** The burst where the rocket was when it crashes: a volumetric fireball rendered in Blender (10 frames, public/games/3d/boom.webp) plus sparks. */
export function Boom() {
  return (
    <div className="rk-boom" aria-hidden="true">
      <i className="rk-flash" />
      <i className="rk-fire" />
      {Array.from({ length: 12 }, (_, k) => <i key={k} className="rk-bit" style={{ '--a': `${k * 30 + (k % 3) * 9}deg`, '--d': `${50 + (k % 4) * 18}px` } as React.CSSProperties} />)}
    </div>
  );
}

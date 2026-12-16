/** Yumi, the Towers mascot: a chibi anime girl drawn in SVG, with a mood per game moment. */
export type Mood = 'idle' | 'happy' | 'nervous' | 'cry' | 'cheer';

const HAIR = '#7b4dff', HAIR_DARK = '#4b23b8', SKIN = '#ffe3d4', SKIN_SHADE = '#f6c6b4';

function Eye({ x, mood }: { x: number; mood: Mood }) {
  if (mood === 'happy' || mood === 'cheer') return <path d={`M${x - 12} 142 Q${x} 128 ${x + 12} 142`} stroke="#2a1450" strokeWidth="4" fill="none" strokeLinecap="round" />;
  if (mood === 'cry') return <path d={`M${x - 12} 136 Q${x} 148 ${x + 12} 136`} stroke="#2a1450" strokeWidth="4" fill="none" strokeLinecap="round" />;
  const small = mood === 'nervous';
  return (
    <g>
      <ellipse cx={x} cy="142" rx="12" ry="15" fill="#fff" />
      <ellipse cx={x} cy="144" rx={small ? 7 : 10} ry={small ? 9 : 13} fill="url(#yumi-iris)" />
      <ellipse cx={x} cy="146" rx={small ? 3 : 4.5} ry={small ? 4 : 6} fill="#1a0838" />
      <circle cx={x - 4} cy="138" r={small ? 2.5 : 3.6} fill="#fff" />
      <circle cx={x + 4} cy="150" r="1.6" fill="#fff" opacity=".9" />
      <path d={`M${x - 14} 132 Q${x} 122 ${x + 14} 131`} stroke="#2a1450" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'happy': case 'cheer': return <path d="M108 170 Q120 188 132 170 Z" fill="#c23d5c" stroke="#7a1d35" strokeWidth="1.5" strokeLinejoin="round" />;
    case 'nervous': return <path d="M107 176 q4 -4 8.5 0 q4.5 4 8.5 0 q4.5 -4 8.5 0" stroke="#7a1d35" strokeWidth="2.5" fill="none" strokeLinecap="round" />;
    case 'cry': return <g><ellipse cx="120" cy="177" rx="12" ry="9" fill="#8e2342" /><ellipse cx="120" cy="182" rx="7" ry="3.5" fill="#e0607c" /></g>;
    default: return <path d="M111 172 Q120 179 129 172" stroke="#7a1d35" strokeWidth="2.5" fill="none" strokeLinecap="round" />;
  }
}

export function Yumi({ mood }: { mood: Mood }) {
  const worried = mood === 'cry' || mood === 'nervous';
  return (
    <svg className={`yumi yumi-${mood}`} viewBox="0 0 240 320" role="img" aria-label={`Yumi looks ${mood === 'cry' ? 'heartbroken' : mood}`}>
      <defs>
        <linearGradient id="yumi-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b1a7a" /><stop offset=".6" stopColor="#8a5cff" /><stop offset="1" stopColor="#d7b8ff" /></linearGradient>
        <linearGradient id="yumi-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={HAIR} /><stop offset="1" stopColor={HAIR_DARK} /></linearGradient>
      </defs>
      <g className="yumi-body">
        {/* long hair behind */}
        <path d="M48 118 Q36 36 120 28 Q204 36 192 118 L204 286 Q162 304 120 292 Q78 304 36 286 Z" fill="url(#yumi-hair)" />
        {/* hoodie with a white sailor collar */}
        <path d="M34 320 Q40 242 120 234 Q200 242 206 320 Z" fill="#2b1d5c" />
        <path d="M78 244 L120 286 L162 244 Q140 238 120 238 Q100 238 78 244 Z" fill="#f4f0ff" />
        <path d="M112 276 L120 296 L128 276 L120 270 Z" fill="#ff5b8a" />
        <rect x="109" y="186" width="22" height="52" rx="8" fill={SKIN_SHADE} />
        {/* face */}
        <path d="M70 112 Q70 186 120 202 Q170 186 170 112 Q170 62 120 58 Q70 62 70 112 Z" fill={SKIN} />
        <ellipse cx="86" cy="164" rx="10" ry="5.5" fill="#ff8fab" opacity={mood === 'cry' ? 0.8 : 0.45} />
        <ellipse cx="154" cy="164" rx="10" ry="5.5" fill="#ff8fab" opacity={mood === 'cry' ? 0.8 : 0.45} />
        <path d={worried ? 'M84 122 L108 128' : 'M86 124 Q97 119 108 123'} stroke="#3b1a7a" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d={worried ? 'M156 122 L132 128' : 'M154 124 Q143 119 132 123'} stroke="#3b1a7a" strokeWidth="3" strokeLinecap="round" fill="none" />
        <Eye x={97} mood={mood} />
        <Eye x={143} mood={mood} />
        <Mouth mood={mood} />
        {/* bangs and side locks */}
        <path d="M64 116 Q64 48 120 44 Q176 48 176 116 Q162 86 148 98 Q141 72 125 94 Q113 70 100 98 Q88 80 76 106 Z" fill="url(#yumi-hair)" />
        <path d="M68 100 Q54 164 70 214 Q80 160 84 108 Z" fill={HAIR} />
        <path d="M172 100 Q186 164 170 214 Q160 160 156 108 Z" fill={HAIR} />
        <path d="M150 54 l5 10 11 1.5 -8 7.5 2 11 -10 -5.5 -10 5.5 2 -11 -8 -7.5 11 -1.5 Z" fill="#FFD166" stroke="#c9952e" strokeWidth="1" />
      </g>
      {mood === 'cry' && (
        <g className="yumi-tears">
          <path d="M84 146 Q78 190 82 236" stroke="#8fd3ff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".85" />
          <path d="M156 146 Q162 190 158 236" stroke="#8fd3ff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".85" />
          <circle className="drop d1" cx="80" cy="200" r="5" fill="#8fd3ff" /><circle className="drop d2" cx="160" cy="200" r="5" fill="#8fd3ff" />
        </g>
      )}
      {mood === 'nervous' && <path className="yumi-sweat" d="M182 104 Q190 120 182 126 Q174 120 182 104 Z" fill="#8fd3ff" />}
      {mood === 'cheer' && <g className="yumi-sparks" fill="#FFD166">{[[30, 60], [206, 52], [214, 170], [22, 190]].map(([cx, cy]) => <path key={cx} d={`M${cx} ${cy - 9} L${cx + 3} ${cy - 3} L${cx + 9} ${cy} L${cx + 3} ${cy + 3} L${cx} ${cy + 9} L${cx - 3} ${cy + 3} L${cx - 9} ${cy} L${cx - 3} ${cy - 3} Z`} />)}</g>}
    </svg>
  );
}

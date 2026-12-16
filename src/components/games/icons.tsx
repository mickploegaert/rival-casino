// Mines art: a brilliant-cut emerald (lit facets) and a cast-iron bomb with a burning fuse. Ids are unique per use via useId.
import { useId } from 'react';
export function Gem() {
  const id = useId().replace(/:/g, '');
  const f = (pts: string, fill: string) => <polygon points={pts} fill={fill} />;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="gem-model">
      <defs><radialGradient id={`gg${id}`} cx=".5" cy=".55" r=".5"><stop offset="0" stopColor="#5cffb4" stopOpacity=".55" /><stop offset="1" stopColor="#5cffb4" stopOpacity="0" /></radialGradient></defs>
      <circle cx="24" cy="26" r="23" fill={`url(#gg${id})`} />
      <ellipse cx="24" cy="45" rx="12" ry="2" fill="#000" opacity=".35" />
      {f('3,18 14,7 12,18', '#7dfcc4')}{f('14,7 24,18 12,18', '#c8ffe6')}{f('14,7 24,7 24,18', '#a4ffd6')}
      {f('24,7 34,7 24,18', '#4fe0a0')}{f('34,7 36,18 24,18', '#2fbf80')}{f('34,7 45,18 36,18', '#1a9a64')}
      {f('3,18 12,18 24,44', '#3fd892')}{f('12,18 24,18 24,44', '#8af5c3')}{f('24,18 36,18 24,44', '#20a86c')}{f('36,18 45,18 24,44', '#0d7a4b')}
      <polygon points="3,18 14,7 34,7 45,18 24,44" fill="none" stroke="#0a5c3c" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M3 18h42" stroke="#0a5c3c" strokeWidth=".9" opacity=".7" />
      <path d="M11 4.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#fff" className="gem-spark" />
    </svg>
  );
}
/** Bomb in the style of the Mines card art: black glossy ball with a purple rim light, a metal cap and a lit fuse. */
export function Mine() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="mine-model">
      <defs>
        <radialGradient id={`mb${id}`} cx=".38" cy=".34" r=".72"><stop offset="0" stopColor="#4a3d6e" /><stop offset=".35" stopColor="#1c1630" /><stop offset="1" stopColor="#06050b" /></radialGradient>
        <linearGradient id={`mr${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b28cff" stopOpacity="0" /><stop offset="1" stopColor="#b28cff" /></linearGradient>
        <linearGradient id={`mc${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1a1626" /><stop offset=".45" stopColor="#5b5570" /><stop offset="1" stopColor="#14111e" /></linearGradient>
        <radialGradient id={`ms${id}`}><stop offset="0" stopColor="#fffbe0" /><stop offset=".3" stopColor="#ffc247" /><stop offset=".65" stopColor="#ff7a1f" stopOpacity=".7" /><stop offset="1" stopColor="#ff5b1f" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="22" cy="45.2" rx="13.5" ry="2.2" fill="#000" opacity=".45" />
      <circle cx="22" cy="28.5" r="15.5" fill={`url(#mb${id})`} />
      <circle cx="22" cy="28.5" r="15" fill="none" stroke={`url(#mr${id})`} strokeWidth="1.6" />
      <ellipse cx="15.5" cy="21.5" rx="5.2" ry="3" fill="#fff" opacity=".28" transform="rotate(-38 15.5 21.5)" />
      <circle cx="14.2" cy="20.4" r="1.3" fill="#fff" opacity=".85" />
      <circle cx="29" cy="33" r="2.1" fill="#120f1c" stroke="#4a4363" strokeWidth=".8" />
      <g transform="rotate(32 29.5 13.5)">
        <rect x="25" y="10" width="9" height="6.5" fill={`url(#mc${id})`} />
        <ellipse cx="29.5" cy="10" rx="4.5" ry="1.6" fill="#3a3550" stroke="#625b7c" strokeWidth=".6" />
        <ellipse cx="29.5" cy="16.5" rx="4.5" ry="1.6" fill={`url(#mc${id})`} />
      </g>
      <path d="M33 9c1.5-3.6 5.4-5 8-3" stroke="#7a5a3a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <g className="mine-spark">
        <circle cx="41.6" cy="5.8" r="6" fill={`url(#ms${id})`} />
        <path d="M41.6 .5v3M41.6 8.1v3M36.3 5.8h3M43.9 5.8h3M38 2.2l1.8 1.8M43.4 7.6l1.8 1.8M45.2 2.2l-1.8 1.8M39.8 7.6 38 9.4" stroke="#ffd166" strokeWidth=".9" strokeLinecap="round" />
        <circle cx="41.6" cy="5.8" r="1.5" fill="#fff" />
      </g>
    </svg>
  );
}

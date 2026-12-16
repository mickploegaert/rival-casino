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
export function Mine() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="mine-model">
      <defs>
        <radialGradient id={`mb${id}`} cx=".36" cy=".32" r=".75"><stop offset="0" stopColor="#5a5f7a" /><stop offset=".45" stopColor="#24263a" /><stop offset="1" stopColor="#08080f" /></radialGradient>
        <linearGradient id={`mc${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d92a8" /><stop offset=".5" stopColor="#e2e5f0" /><stop offset="1" stopColor="#5d6178" /></linearGradient>
        <radialGradient id={`ms${id}`}><stop offset="0" stopColor="#fff6c2" /><stop offset=".4" stopColor="#ffb347" /><stop offset="1" stopColor="#ff5b2e" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="22" cy="45" rx="13" ry="2.2" fill="#000" opacity=".4" />
      <circle cx="22" cy="28" r="15.5" fill={`url(#mb${id})`} />
      <path d="M8.5 31a15.5 15.5 0 0 0 27 0" fill="none" stroke="#ff5b6b" strokeOpacity=".55" strokeWidth="1.2" />
      <ellipse cx="16" cy="21" rx="5" ry="3.2" fill="#fff" opacity=".35" transform="rotate(-35 16 21)" />
      <circle cx="14.5" cy="19.5" r="1.4" fill="#fff" opacity=".8" />
      <rect x="26" y="9.5" width="9" height="7" rx="1.6" fill={`url(#mc${id})`} stroke="#2a2c3d" strokeWidth=".8" transform="rotate(38 30.5 13)" />
      <path d="M33.5 9.5c2-4 6.5-5 8.5-2.5" stroke="#a5713d" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="42.2" cy="6.6" r="5.5" fill={`url(#ms${id})`} className="mine-spark" />
      <circle cx="42.2" cy="6.6" r="1.6" fill="#fff" />
    </svg>
  );
}

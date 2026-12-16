// RIVAL "Night Court" deck: original vector cards drawn in code (no image files, crisp at any size).
// Style guide: 4px outlines in navy, flat fills with one soft gradient, light from top left, four suit colours
// (spades indigo, hearts red, diamonds amber, clubs teal) so suits differ by shape AND colour.
import type { CSSProperties } from 'react';

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
export const SUIT_CHARS = ['♠', '♥', '♦', '♣'];
const INK = '#0A0D24', IVORY = '#F6F1E3', GOLD = '#E8B64B';
export const SUIT_COLORS = ['#2B2F8F', '#D8404E', '#C9711B', '#0F766E'];

/** Suit shapes in a 100×100 box. */
function Suit({ s, x, y, size, flip }: { s: number; x: number; y: number; size: number; flip?: boolean }) {
  const t = `translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})${flip ? ' rotate(180 50 50)' : ''}`;
  const fill = SUIT_COLORS[s];
  if (s === 0) return <path transform={t} fill={fill} d="M50 6C64 26 94 40 94 60c0 14-11 22-23 22-8 0-14-4-17-9 1 11 5 17 12 21H34c7-4 11-10 12-21-3 5-9 9-17 9C17 82 6 74 6 60 6 40 36 26 50 6Z" />;
  if (s === 1) return <path transform={t} fill={fill} d="M50 90C20 68 6 52 6 33 6 19 17 9 30 9c10 0 17 6 20 14 3-8 10-14 20-14 13 0 24 10 24 24 0 19-14 35-44 57Z" />;
  if (s === 2) return <path transform={t} fill={fill} d="M50 4 86 50 50 96 14 50Z" />;
  return <g transform={t} fill={fill}><circle cx="50" cy="28" r="19" /><circle cx="28" cy="58" r="19" /><circle cx="72" cy="58" r="19" /><path d="M45 56c0 18-5 29-13 38h36c-8-9-13-20-13-38Z" /></g>;
}

const C = [78, 125, 172], R = [82, 129, 175, 221, 268];
const PIPS: Record<number, [number, number][]> = {
  2: [[1, 0], [1, 4]], 3: [[1, 0], [1, 2], [1, 4]], 4: [[0, 0], [2, 0], [0, 4], [2, 4]], 5: [[0, 0], [2, 0], [1, 2], [0, 4], [2, 4]],
  6: [[0, 0], [2, 0], [0, 2], [2, 2], [0, 4], [2, 4]], 7: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4]],
  8: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4]],
  9: [[0, 0], [2, 0], [0, 1.5], [2, 1.5], [1, 2], [0, 2.5], [2, 2.5], [0, 4], [2, 4]],
  10: [[0, 0], [2, 0], [1, 0.75], [0, 1.5], [2, 1.5], [0, 2.5], [2, 2.5], [1, 3.25], [0, 4], [2, 4]],
};
const rowY = (r: number) => R[0] + (r * (R[4] - R[0])) / 4;

/** Court figures of the Night Court: the Lamplighter (J), the Astronomer (Q), the Warden (K). Top half; mirrored below. */
function Figure({ rank, s }: { rank: number; s: number }) {
  const acc = SUIT_COLORS[s];
  return (
    <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
      <path d="M68 175c4-28 22-44 57-44s53 16 57 44Z" fill={acc} />
      <path d="M104 175c3-14 10-22 21-22s18 8 21 22Z" fill={GOLD} />
      <circle cx="125" cy="112" r="21" fill={IVORY} />
      <path d="M116 112h4M130 112h4" strokeLinecap="round" />
      {rank === 10 && <><path d="M101 101c6-20 42-20 48 0Z" fill={acc} /><path d="M146 98c10-14 22-16 28-12-10 2-18 8-24 18Z" fill={GOLD} />
        <rect x="160" y="132" width="14" height="22" rx="4" fill={GOLD} /><path d="M167 132v-8" /></>}
      {rank === 11 && <><path d="M104 98c2-16 40-16 42 0-12-6-30-6-42 0Z" fill={INK} /><path d="M118 84a14 14 0 1 0 14 0 10 10 0 1 1-14 0Z" fill={GOLD} />
        <circle cx="84" cy="140" r="9" fill={IVORY} /><path d="M84 149v20" /></>}
      {rank === 12 && <><path d="M106 96V70h38v26Z" fill={INK} /><path d="M125 74l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill={GOLD} strokeWidth="2" />
        <path d="M100 96h50" strokeWidth="5" /><path d="M170 175V120" strokeWidth="5" /><circle cx="170" cy="116" r="6" fill={GOLD} /></>}
      <g stroke="none"><Suit s={s} x={rank === 10 ? 84 : rank === 11 ? 168 : 84} y={rank === 12 ? 145 : rank === 11 ? 150 : 140} size={24} /></g>
    </g>
  );
}

export function CardFace({ c }: { c: number }) {
  const r = c % 13, s = Math.floor(c / 13) % 4, rank = RANKS[r];
  const color = SUIT_COLORS[s];
  return (
    <svg viewBox="0 0 250 350" className="card-svg" role="img" aria-label={`${rank === 'A' ? 'Ace' : rank === 'J' ? 'Jack' : rank === 'Q' ? 'Queen' : rank === 'K' ? 'King' : rank} of ${SUIT_NAMES[s]}`}>
      <rect width="250" height="350" fill={IVORY} />
      {[false, true].map(f => (
        <g key={String(f)} transform={f ? 'rotate(180 125 175)' : undefined}>
          <text x="30" y="56" textAnchor="middle" fontFamily="Space Grotesk, system-ui, sans-serif" fontWeight="800" fontSize={rank === '10' ? 38 : 46} fill={color} letterSpacing={rank === '10' ? -3 : 0}>{rank}</text>
          <Suit s={s} x={30} y={82} size={28} />
        </g>
      ))}
      {r === 0 && <g>
        <circle cx="125" cy="175" r="78" fill="none" stroke={GOLD} strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
        <circle cx="125" cy="175" r="66" fill="none" stroke={color} strokeOpacity=".25" strokeWidth="2" />
        <Suit s={s} x={125} y={175} size={104} />
      </g>}
      {r >= 1 && r <= 9 && PIPS[r + 1].map(([col, row], i) => <Suit key={i} s={s} x={C[col]} y={rowY(row)} size={40} flip={row > 2} />)}
      {r >= 10 && <g>
        <rect x="56" y="44" width="138" height="262" rx="10" fill="#fff" stroke={color} strokeWidth="3" />
        <clipPath id={`half-${c}`}><rect x="56" y="44" width="138" height="131" /></clipPath>
        {[0, 180].map(rot => <g key={rot} transform={`rotate(${rot} 125 175)`} clipPath={`url(#half-${c})`}><Figure rank={r} s={s} /></g>)}
        <path d="M60 175h130" stroke={GOLD} strokeWidth="3" />
      </g>}
    </svg>
  );
}

/** Card back: navy guilloche with the RIVAL mark in a gold medallion. */
export function CardBack({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 250 350" className="card-svg" style={style} aria-hidden="true">
      <rect width="250" height="350" fill={INK} />
      <rect x="12" y="12" width="226" height="326" rx="12" fill="none" stroke={GOLD} strokeWidth="3" />
      <rect x="22" y="22" width="206" height="306" rx="8" fill="#12163A" stroke={GOLD} strokeOpacity=".5" />
      <g fill="none" stroke="#4F5BFF" strokeOpacity=".45" strokeWidth="1.2">
        {Array.from({ length: 18 }, (_, i) => <ellipse key={i} cx="125" cy="175" rx="92" ry="34" transform={`rotate(${i * 10} 125 175)`} />)}
      </g>
      <g fill="none" stroke={GOLD} strokeOpacity=".35">
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M22 ${40 + i * 25} L125 ${22 + i * 25} L228 ${40 + i * 25}`} />)}
      </g>
      <circle cx="125" cy="175" r="44" fill={INK} stroke={GOLD} strokeWidth="4" />
      <image href="/brand/rival-mark.svg" x="97" y="147" width="56" height="56" />
    </svg>
  );
}

// RIVAL playing cards: a full deck (pips, indexes in both corners, court cards with Blender emblems), drawn in code so they stay crisp.
// Back: midnight blue with the RIVAL emblem (public/brand/rival-emblem.png). Suits differ by shape and colour.
import type { CSSProperties } from 'react';

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
export const SUIT_CHARS = ['♠', '♥', '♦', '♣'];
export const SUIT_COLORS = ['#141A3A', '#E0364F', '#E0364F', '#141A3A'];

/** Suit shapes in a 100×100 box. */
function Suit({ s, x, y, size }: { s: number; x: number; y: number; size: number }) {
  const t = `translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})`;
  const fill = SUIT_COLORS[s];
  if (s === 0) return <path transform={t} fill={fill} d="M50 4C62 24 95 38 95 62c0 14-11 23-23 23-8 0-14-4-18-10 1 10 5 16 12 21H34c7-5 11-11 12-21-4 6-10 10-18 10C16 85 5 76 5 62 5 38 38 24 50 4Z" />;
  if (s === 1) return <path transform={t} fill={fill} d="M50 92C19 70 4 53 4 33 4 18 16 7 30 7c10 0 17 6 20 14 3-8 10-14 20-14 14 0 26 11 26 26 0 20-15 37-46 59Z" />;
  if (s === 2) return <path transform={t} fill={fill} d="M50 3C60 20 74 36 90 50 74 64 60 80 50 97 40 80 26 64 10 50 26 36 40 20 50 3Z" />;
  return <g transform={t} fill={fill}><circle cx="50" cy="27" r="20" /><circle cx="26" cy="58" r="20" /><circle cx="74" cy="58" r="20" /><path d="M44 52c0 20-5 32-13 42h38c-8-10-13-22-13-42Z" /></g>;
}

// Pip spots on the 250×350 face: three columns, four rows (plus the in-between rows for 7, 8, 10). Lower pips are drawn upside down.
const C = [80, 125, 170], R = [80, 141, 209, 270], MID = 175;
const PIPS: Record<string, [number, number][]> = {
  '2': [[1, R[0]], [1, R[3]]], '3': [[1, R[0]], [1, MID], [1, R[3]]],
  '4': [[0, R[0]], [2, R[0]], [0, R[3]], [2, R[3]]], '5': [[0, R[0]], [2, R[0]], [1, MID], [0, R[3]], [2, R[3]]],
  '6': [[0, R[0]], [2, R[0]], [0, MID], [2, MID], [0, R[3]], [2, R[3]]],
  '7': [[0, R[0]], [2, R[0]], [1, 128], [0, MID], [2, MID], [0, R[3]], [2, R[3]]],
  '8': [[0, R[0]], [2, R[0]], [1, 128], [0, MID], [2, MID], [1, 222], [0, R[3]], [2, R[3]]],
  '9': [[0, R[0]], [2, R[0]], [0, R[1]], [2, R[1]], [1, MID], [0, R[2]], [2, R[2]], [0, R[3]], [2, R[3]]],
  '10': [[0, R[0]], [2, R[0]], [1, 111], [0, R[1]], [2, R[1]], [0, R[2]], [2, R[2]], [1, 239], [0, R[3]], [2, R[3]]],
};
const COURT: Record<string, string> = { J: 'swords', Q: 'tiara', K: 'crown' };

function Index({ rank, s }: { rank: string; s: number }) {
  return (
    <g>
      <text x="31" y="54" textAnchor="middle" fontFamily="Space Grotesk, Inter, system-ui, sans-serif" fontWeight="700" fontSize="42" letterSpacing={rank === '10' ? -5 : 0} fill={SUIT_COLORS[s]}>{rank}</text>
      <Suit s={s} x={31} y={78} size={24} />
    </g>
  );
}

export function CardFace({ c }: { c: number }) {
  const r = c % 13, s = Math.floor(c / 13) % 4, rank = RANKS[r];
  const full = rank === 'A' ? 'Ace' : rank === 'J' ? 'Jack' : rank === 'Q' ? 'Queen' : rank === 'K' ? 'King' : rank;
  const court = COURT[rank];
  return (
    <svg viewBox="0 0 250 350" className="card-svg" role="img" aria-label={`${full} of ${SUIT_NAMES[s]}`}>
      <defs>
        <linearGradient id="cf-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#efedf6" /></linearGradient>
        <linearGradient id="cf-court" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2a86" /><stop offset="1" stopColor="#1a1240" /></linearGradient>
      </defs>
      <rect width="250" height="350" fill="url(#cf-paper)" />
      <Index rank={rank} s={s} />
      <g transform="rotate(180 125 175)"><Index rank={rank} s={s} /></g>
      {court ? (
        <g>
          <rect x="58" y="44" width="134" height="262" rx="6" fill="url(#cf-court)" stroke="#d6a640" strokeWidth="3" />
          <rect x="65" y="51" width="120" height="248" rx="3" fill="none" stroke="#d6a640" strokeOpacity=".45" strokeWidth="1.5" />
          <image href={`/games/3d/emblem-${court}.webp`} x="69" y="110" width="112" height="112" />
          <Suit s={s} x={125} y={258} size={30} />
          <text x="125" y="88" textAnchor="middle" fontFamily="var(--rv-brand), Space Grotesk, sans-serif" fontSize="30" fill="#f2d48a">{rank}</text>
        </g>
      ) : rank === 'A' ? (
        <g>
          <Suit s={s} x={125} y={168} size={118} />
          <text x="125" y="262" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="13" letterSpacing="5" fill={SUIT_COLORS[s]} opacity=".55">RIVAL</text>
        </g>
      ) : PIPS[rank].map(([col, y], i) => (
        <g key={i} transform={y > MID ? `rotate(180 ${C[col]} ${y})` : undefined}><Suit s={s} x={C[col]} y={y} size={40} /></g>
      ))}
    </svg>
  );
}

export function CardBack({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 250 350" className="card-svg" style={style} aria-hidden="true">
      <defs>
        <pattern id="bk-dots" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="#1B1840" /><path d="M0 9h18M9 0v18" stroke="#2B2560" strokeWidth="2" /></pattern>
      </defs>
      <rect width="250" height="350" fill="#141233" />
      <rect x="14" y="14" width="222" height="322" rx="14" fill="url(#bk-dots)" stroke="#6540D9" strokeWidth="3" />
      <rect x="24" y="24" width="202" height="302" rx="9" fill="none" stroke="#9565FF" strokeOpacity=".35" strokeWidth="2" />
      <circle cx="125" cy="175" r="62" fill="#141233" stroke="#9565FF" strokeOpacity=".6" strokeWidth="3" />
      <image href="/brand/rival-emblem.png" x="73" y="137" width="104" height="76" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}

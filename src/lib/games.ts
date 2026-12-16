export type GameInfo = { slug: string; name: string; line: string; art: string; isNew?: boolean };

// Lobby art is drawn in CSS from the brand palette, so no image files are needed.
export const GAMES: GameInfo[] = [
  { slug: 'crash', name: 'Crash', line: 'Cash out before the curve breaks.', art: 'radial-gradient(120% 90% at 0% 100%,#6540D9 0 30%,transparent 31%),linear-gradient(160deg,#211D2C,#0B0B10)' },
  { slug: 'duel', name: 'Rival Duel', line: 'You against the rival. Higher roll takes 1.98×.', art: 'linear-gradient(115deg,#211D2C 0 49%,#0B0B10 49% 51%,#6540D9 51%)', isNew: true },
  { slug: 'mines', name: 'Mines', line: 'Find gems, dodge mines, stop when you like.', art: 'conic-gradient(from 45deg at 50% 50%,#9565FF 0 25%,#211D2C 0 50%,#17151F 0 75%,#211D2C 0)' },
  { slug: 'plinko', name: 'Plinko', line: 'Drop the ball. Eight rows, nine buckets.', art: 'radial-gradient(circle at 50% 30%,#C4AEFF 0 10%,transparent 11%),repeating-radial-gradient(circle at 50% 120%,#211D2C 0 18px,#17151F 18px 36px)' },
  { slug: 'dice', name: 'Dice', line: 'Set your target. Roll over it.', art: 'radial-gradient(circle at 70% 30%,#9565FF 0 18%,transparent 19%),linear-gradient(160deg,#211D2C,#0B0B10)' },
  { slug: 'limbo', name: 'Limbo', line: 'Name a multiplier. Hope it holds.', art: 'linear-gradient(#0B0B10,#0B0B10) 0 0/100% 40% no-repeat,radial-gradient(ellipse at 50% 100%,#C4AEFF 0 22%,#6540D9 23% 40%,#17151F 41%)' },
  { slug: 'towers', name: 'Towers', line: 'Climb eight floors. One trap on each.', art: 'repeating-linear-gradient(0deg,#17151F 0 22px,#211D2C 22px 26px),linear-gradient(90deg,transparent 60%,#6540D9 60% 80%,transparent 80%)' },
];

export const gameBySlug = (slug: string) => GAMES.find(g => g.slug === slug);

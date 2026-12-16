export type GameInfo = { slug: string; name: string; line: string; kind: 'original' | 'slot'; rtp: number; isNew?: boolean };

// Card art lives in public/games/<slug>.svg.
export const GAMES: GameInfo[] = [
  { slug: 'crash', name: 'Crash', line: 'Cash out before the curve breaks.', kind: 'original', rtp: 99 },
  { slug: 'duel', name: 'Rival Duel', line: 'You against a rival. Higher roll takes 1.98×.', kind: 'original', rtp: 99, isNew: true },
  { slug: 'mines', name: 'Mines', line: 'Find gems, dodge mines, stop when you like.', kind: 'original', rtp: 99 },
  { slug: 'plinko', name: 'Plinko', line: 'Drop the ball. Up to sixteen rows.', kind: 'original', rtp: 99 },
  { slug: 'dice', name: 'Dice', line: 'Set your target. Roll over it.', kind: 'original', rtp: 99 },
  { slug: 'limbo', name: 'Limbo', line: 'Name a multiplier. Hope it holds.', kind: 'original', rtp: 99 },
  { slug: 'towers', name: 'Towers', line: 'Climb eight floors. Pick the safe door.', kind: 'original', rtp: 99 },
  { slug: 'kingdoms', name: 'Rival Kingdoms', line: 'Tumbling gems and multiplier orbs, up to 5,000×.', kind: 'slot', rtp: 96.5, isNew: true },
  { slug: 'blades', name: 'Crossed Blades', line: '10 lines, wilds and free spins at double pay.', kind: 'slot', rtp: 96.5, isNew: true },
  { slug: 'sevens', name: 'Neon Sevens', line: 'Classic three reels, five lines.', kind: 'slot', rtp: 96.5 },
];
export const ORIGINALS = GAMES.filter(g => g.kind === 'original');
export const SLOT_GAMES = GAMES.filter(g => g.kind === 'slot');

export const gameBySlug = (slug: string) => GAMES.find(g => g.slug === slug);

export type GameInfo = {
  slug: string; name: string; line: string; kind: 'original' | 'slot';
  rtp: number; color: string; tags: string[]; about: string; isNew?: boolean; live?: boolean;
};

// Card art lives in public/games/<slug>.svg. `color` themes the card glow and the game page.
export const GAMES: GameInfo[] = [
  { slug: 'crash', name: 'Crash', line: 'Cash out before the curve breaks.', kind: 'original', rtp: 99, color: '#9565FF', live: true, tags: ['Multiplayer', 'Live'],
    about: 'Everyone flies in the same round. The multiplier climbs until it crashes; cash out before that and your bet is multiplied. The crash point is fixed by a seed whose hash is shown before betting closes.' },
  { slug: 'duel', name: 'Rival Duel', line: 'You against a rival. Higher roll takes 1.98×.', kind: 'original', rtp: 99, color: '#FF4FB8', isNew: true, tags: ['PvP', 'RIVAL only'],
    about: 'Post a challenge or accept one. Both players roll 0 to 100; the higher roll takes 1.98× the stake and a tie refunds both. You can also duel the house.' },
  { slug: 'mines', name: 'Mines', line: 'Find gems, dodge mines, stop when you like.', kind: 'original', rtp: 99, color: '#2FD6A0', tags: ['Strategy'],
    about: 'Pick how many mines hide in 25 tiles. Every gem raises the multiplier; cash out whenever you like. Hit a mine and the round is lost.' },
  { slug: 'plinko', name: 'Plinko', line: 'Drop the ball. Up to sixteen rows.', kind: 'original', rtp: 99, color: '#E05CFF', tags: ['Classic'],
    about: 'Drop a ball through the pegs and win the multiplier of the bucket it lands in. More rows and higher risk mean bigger edges and emptier middles.' },
  { slug: 'dice', name: 'Dice', line: 'Set your target. Roll over it.', kind: 'original', rtp: 99, color: '#6C7CFF', tags: ['Classic', 'Fast'],
    about: 'Choose a number. Roll above it to win; the higher the target, the bigger the payout.' },
  { slug: 'limbo', name: 'Limbo', line: 'Name a multiplier. Hope it holds.', kind: 'original', rtp: 99, color: '#38D3E8', tags: ['Fast'],
    about: 'Pick a target multiplier. If the result reaches it, you win your bet times the target.' },
  { slug: 'towers', name: 'Towers', line: 'Climb eight floors. Pick the safe door.', kind: 'original', rtp: 99, color: '#FFB347', tags: ['Strategy'],
    about: 'Each floor has one trap. Pick a safe door to climb and grow the multiplier; cash out any time.' },
  { slug: 'kingdoms', name: 'Rival Kingdoms', line: 'Tumbling gems and multiplier orbs, up to 5,000×.', kind: 'slot', rtp: 96.5, color: '#FFD166', isNew: true, tags: ['Tumble', 'Multipliers'],
    about: '8 or more of a symbol anywhere pays. Winners vanish and new symbols fall in. Orbs left on the board multiply the total win. Maximum win 5,000×.' },
  { slug: 'blades', name: 'Crossed Blades', line: '10 lines, wilds and free spins at double pay.', kind: 'slot', rtp: 96.5, color: '#8E7CFF', isNew: true, tags: ['Free spins', 'Wilds'],
    about: '10 lines paid left to right. The RIVAL wild stands in for any symbol. Three portals start 8 free spins at double pay. Maximum win 2,500×.' },
  { slug: 'sevens', name: 'Neon Sevens', line: 'Classic three reels, five lines.', kind: 'slot', rtp: 96.5, color: '#FF4FB8', tags: ['Classic'],
    about: 'Three in a row on any of five lines. Sevens pay the most. Maximum win 1,000×.' },
];
export const ORIGINALS = GAMES.filter(g => g.kind === 'original');
export const SLOT_GAMES = GAMES.filter(g => g.kind === 'slot');

export const gameBySlug = (slug: string) => GAMES.find(g => g.slug === slug);

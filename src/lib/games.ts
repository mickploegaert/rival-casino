export type GameInfo = {
  slug: string; name: string; line: string; kind: 'original';
  rtp: number; color: string; tags: string[]; about: string; isNew?: boolean; live?: boolean;
};

// Card art lives in public/games/<slug>.svg. `color` themes the card glow and the game page.
export const GAMES: GameInfo[] = [
  { slug: 'crash', name: 'Crash', line: 'Cash out before the curve breaks.', kind: 'original', rtp: 99, color: '#9565FF', live: true, tags: ['Multiplayer', 'Live'],
    about: 'Everyone flies in the same round. The multiplier climbs until it crashes; cash out before that and your bet is multiplied. The crash point is fixed by a seed whose hash is shown before betting closes.' },
  { slug: 'duel', name: 'Rival Duel', line: 'You against a rival. Higher roll takes 1.98×.', kind: 'original', rtp: 99, color: '#FF4FB8', isNew: true, tags: ['PvP', 'RIVAL only'],
    about: 'Post a challenge or accept one. Both players roll 0 to 100; the higher roll takes 1.98× the stake and a tie refunds both. You can also duel the house.' },
  { slug: 'blackjack', name: 'Blackjack', line: 'Beat the dealer to 21. Blackjack pays 3 to 2.', kind: 'original', rtp: 99.4, color: '#2FD6A0', isNew: true, tags: ['Cards', 'Strategy', 'Classic'],
    about: 'Classic blackjack against the dealer. Blackjack pays 3 to 2, the dealer stands on all 17s and peeks for blackjack, you can double on any first two cards and split a pair once. The 99.4% return assumes perfect basic strategy; mistakes lower it. Cards come from your seeds, one independent draw per card (an infinite deck).' },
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
];
export const ORIGINALS = GAMES;

export const gameBySlug = (slug: string) => GAMES.find(g => g.slug === slug);

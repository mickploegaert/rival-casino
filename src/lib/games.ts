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
  { slug: 'blackjack', name: 'Blackjack', line: 'Beat the dealer to 21. Blackjack pays 3 to 2.', kind: 'original', rtp: 99.7, color: '#2FD6A0', isNew: true, tags: ['Cards', 'Strategy', 'Classic'],
    about: 'Blackjack from a fresh 6-deck shoe every round, shuffled by your seeds. Blackjack pays 3 to 2, the dealer stands on all 17s and peeks for blackjack, insurance pays 2 to 1. Double on any first two cards, also after a split; split up to 4 hands; split aces get one card; late surrender gives half your bet back. The 99.7% return assumes basic strategy (4 million simulated rounds); insurance returns 92.6%. Side bets: Perfect Pairs (your first two cards: mixed pair 6:1, coloured pair 12:1, perfect pair 24:1; 92.3%) and 21+3 (your two cards plus the dealer up card as a poker hand: flush 5:1, straight 10:1, three of a kind 30:1, straight flush 40:1, suited trips 100:1; 95.4%).' },
  { slug: 'mines', name: 'Mines', line: 'Find gems, dodge mines, stop when you like.', kind: 'original', rtp: 99, color: '#2FD6A0', tags: ['Strategy'],
    about: 'Pick how many mines hide in 25 tiles. Every gem raises the multiplier; cash out whenever you like. Hit a mine and the round is lost.' },
  { slug: 'plinko', name: 'Plinko', line: 'Drop the ball. Up to sixteen rows.', kind: 'original', rtp: 99, color: '#E05CFF', tags: ['Classic'],
    about: 'Drop a ball through the pegs and win the multiplier of the bucket it lands in. More rows and higher risk mean bigger edges and emptier middles.' },
  { slug: 'dice', name: 'Dice', line: 'Set your target. Roll over it.', kind: 'original', rtp: 99, color: '#6C7CFF', tags: ['Classic', 'Fast'],
    about: 'Choose a number. Roll above it to win; the higher the target, the bigger the payout.' },
  { slug: 'limbo', name: 'Limbo', line: 'Name a multiplier. Hope it holds.', kind: 'original', rtp: 99, color: '#38D3E8', tags: ['Fast'],
    about: 'Pick a target multiplier. If the result reaches it, you win your bet times the target.' },
  { slug: 'towers', name: 'Towers', line: 'Climb nine floors with Yumi. Five difficulties, up to 259,000×.', kind: 'original', rtp: 99, color: '#FFB347', tags: ['Strategy'],
    about: 'Nine floors. Easy, Medium and Hard hide one trap behind 4, 3 or 2 doors; Expert hides two of 3, Master three of 4. Pick a safe door to climb and grow the multiplier; cash out any time. Each floor multiplies by doors ÷ safe doors before the 1% edge.' },
  { slug: 'bullrun', name: 'Bull Run', line: 'Up or down? Pick a side, add leverage, sell in time.', kind: 'original', rtp: 99, color: '#2FD6A0', isNew: true, tags: ['Trading', 'Fast'],
    about: 'A price starts at 1,000 and ticks four times a second for 30 seconds, up or down by up to 0.5% with no drift. Bet Up or Down with 1× to 1,000× leverage: you win leverage times the move, and you bust when the move against you eats your stake (10% at 10×, 1% at 100×). Sell any time, or set an auto sell multiplier. Still open after 30 seconds? It sells at the last tick. The price path is fixed by your seeds when you bet.' },
];
export const ORIGINALS = GAMES;

export const gameBySlug = (slug: string) => GAMES.find(g => g.slug === slug);

/** Games with the new finished card art (frame and name baked in, public/games/<slug>.webp). The rest still use their SVG. */
const ART: Record<string, string> = Object.fromEntries(['crash', 'duel', 'blackjack', 'mines', 'plinko', 'dice', 'limbo', 'towers'].map(s => [s, `/games/${s}.webp`]));
ART.bullrun = '/games/bullrun-card.svg'; // drawn placeholder until there is a rendered card like the others
export const POSTER_ART = new Set(Object.keys(ART));
export const artOf = (slug: string) => ART[slug] ?? `/games/${slug}.svg`;

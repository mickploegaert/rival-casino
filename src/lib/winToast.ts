// Results from the games: showWin puts the multiplier and payout card in the middle of the game, noteResult feeds the "last results" row.
export type Win = { id: number; game: string; multiplier: number; payout: number };
export type Result = { id: number; game: string; multiplier: number; win: boolean };

/** A win (or, with always, a push: your stake back) shown as the card in the middle of the game. */
export function showWin(game: string, multiplier: number, payout: number, always = false) {
  if (typeof window === 'undefined' || !(payout > 0) || (!always && !(multiplier > 1))) return;
  dispatchEvent(new CustomEvent<Win>('rival-win', { detail: { id: Date.now() + Math.random(), game, multiplier, payout } }));
}

export function noteResult(game: string, multiplier: number, win: boolean) {
  if (typeof window === 'undefined') return;
  dispatchEvent(new CustomEvent<Result>('rival-result', { detail: { id: Date.now() + Math.random(), game, multiplier, win } }));
}

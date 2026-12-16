// A small "you won" card: games call showWin, the Shell shows the toast.
export type Win = { id: number; game: string; multiplier: number; payout: number };
export function showWin(game: string, multiplier: number, payout: number) {
  if (typeof window === 'undefined' || !(payout > 0) || !(multiplier > 1)) return;
  dispatchEvent(new CustomEvent<Win>('rival-win', { detail: { id: Date.now() + Math.random(), game, multiplier, payout } }));
}

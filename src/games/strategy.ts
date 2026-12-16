// Basic strategy for this table: 6 decks, dealer stands on all 17s, double after split, late surrender.
// Cards are 0..51 as in blackjack.ts (rank = c % 13, 0 = ace).
import { total } from './blackjack.ts';

export type Move = 'Hit' | 'Stand' | 'Double' | 'Split' | 'Surrender';
const val = (c: number) => Math.min((c % 13) + 1, 10);

export function hint(cards: number[], up: number, can: { split: boolean; double: boolean; surrender: boolean }): Move {
  const d = val(up) === 1 ? 11 : val(up);
  const { total: t, soft } = total(cards);
  const dbl = (orElse: Move): Move => (can.double ? 'Double' : orElse);
  if (can.split && cards.length === 2 && val(cards[0]) === val(cards[1])) {
    const p = val(cards[0]);
    const split = p === 1 || p === 8 || (p === 9 && d !== 7 && d < 10) || (p === 7 && d <= 7) || (p === 6 && d <= 6)
      || (p === 4 && (d === 5 || d === 6)) || ((p === 2 || p === 3) && d <= 7);
    if (split) return 'Split';
  }
  if (can.surrender && !soft && ((t === 16 && d >= 9) || (t === 15 && d === 10))) return 'Surrender';
  if (soft) {
    if (t >= 20) return 'Stand';
    if (t === 19) return d === 6 ? dbl('Stand') : 'Stand';
    if (t === 18) return d <= 6 ? dbl('Stand') : d <= 8 ? 'Stand' : 'Hit';
    if (t === 17) return d >= 3 && d <= 6 ? dbl('Hit') : 'Hit';
    if (t >= 15) return d >= 4 && d <= 6 ? dbl('Hit') : 'Hit';
    return d >= 5 && d <= 6 ? dbl('Hit') : 'Hit';
  }
  if (t >= 17) return 'Stand';
  if (t >= 13) return d <= 6 ? 'Stand' : 'Hit';
  if (t === 12) return d >= 4 && d <= 6 ? 'Stand' : 'Hit';
  if (t === 11) return dbl('Hit');
  if (t === 10) return d <= 9 ? dbl('Hit') : 'Hit';
  if (t === 9) return d >= 3 && d <= 6 ? dbl('Hit') : 'Hit';
  return 'Hit';
}

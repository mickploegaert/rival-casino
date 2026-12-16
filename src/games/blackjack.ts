// RIVAL Blackjack rules, pure: the caller supplies the cards in deal order (from the seed stream on the server).
// Infinite deck (each card is an independent 1-in-52 draw), dealer stands on all 17s, dealer peeks for blackjack
// with an ace or ten showing, blackjack pays 3:2, double on any first two cards (also after a split), one split,
// split aces get one card each. No insurance. House edge with perfect basic strategy: 0.59% of the first bet
// (3 million simulated rounds), so the return is about 99.4%.

export type Hand = { cards: number[]; bet: number; doubled?: boolean; done?: boolean; fromSplit?: boolean };
export type State = { hands: Hand[]; dealer: number[]; active: number; drawn: number; over: boolean };
export type Draw = (k: number) => number; // k-th card of the round, 0–51

export const rankOf = (c: number) => c % 13; // 0 = A, 1–9 = 2–10, 10 J, 11 Q, 12 K
const valueOf = (c: number) => Math.min(rankOf(c) + 1, 10);

/** Best total and whether an ace still counts as 11. */
export function total(cards: number[]) {
  let t = 0, aces = 0;
  for (const c of cards) { t += valueOf(c); if (rankOf(c) === 0) aces++; }
  const soft = aces > 0 && t + 10 <= 21;
  return { total: soft ? t + 10 : t, soft };
}
export const isBlackjack = (h: Hand) => !h.fromSplit && h.cards.length === 2 && total(h.cards).total === 21;

export function deal(draw: Draw): State {
  const s: State = { hands: [{ cards: [draw(0), draw(2)], bet: 1 }], dealer: [draw(1), draw(3)], active: 0, drawn: 4, over: false };
  const up = valueOf(s.dealer[0]);
  const dealerBJ = total(s.dealer).total === 21;
  // Dealer peeks with an ace or ten up; a player blackjack also ends the round at once.
  if ((dealerBJ && (up === 1 || up === 10)) || isBlackjack(s.hands[0])) s.over = true;
  return s;
}

export function canSplit(s: State) {
  const h = s.hands[s.active];
  return !s.over && s.hands.length === 1 && h.cards.length === 2 && rankOf(h.cards[0]) === rankOf(h.cards[1]);
}
export function canDouble(s: State) {
  const h = s.hands[s.active];
  return !s.over && h.cards.length === 2 && !h.done;
}

export type Action = 'hit' | 'stand' | 'double' | 'split';

/** Applies one player action and returns the new state; extra stake (double, split) is in hand.bet. */
export function act(prev: State, action: Action, draw: Draw): State {
  if (prev.over) throw new Error('Round is over');
  const s: State = structuredClone(prev);
  const h = s.hands[s.active];
  const next = () => draw(s.drawn++);
  if (action === 'split') {
    if (!canSplit(s)) throw new Error('You can only split a pair, once');
    const aces = rankOf(h.cards[0]) === 0;
    s.hands = [{ cards: [h.cards[0], next()], bet: 1, fromSplit: true }, { cards: [h.cards[1], next()], bet: 1, fromSplit: true }];
    if (aces) s.hands.forEach(x => (x.done = true));
  } else if (action === 'double') {
    if (!canDouble(s)) throw new Error('Double only on your first two cards');
    h.bet = 2; h.doubled = true; h.cards.push(next()); h.done = true;
  } else if (action === 'hit') {
    h.cards.push(next());
  } else if (action === 'stand') {
    h.done = true;
  } else throw new Error('Unknown action');

  for (const x of s.hands) if (total(x.cards).total >= 21) x.done = true;
  const open = s.hands.findIndex(x => !x.done);
  if (open >= 0) { s.active = open; return s; }

  // Every hand finished: the dealer plays unless all hands busted.
  if (s.hands.some(x => total(x.cards).total <= 21)) while (total(s.dealer).total < 17) s.dealer.push(next());
  s.over = true;
  return s;
}

/** Total returned, in base bets (stake included): 0 = lost everything, 2.5 = blackjack on one hand. */
export function payout(s: State) {
  const d = total(s.dealer).total;
  const dealerBJ = s.dealer.length === 2 && d === 21;
  return s.hands.reduce((sum, h) => {
    const p = total(h.cards).total;
    if (isBlackjack(h)) return sum + (dealerBJ ? h.bet : h.bet * 2.5);
    if (p > 21 || dealerBJ) return sum;
    if (d > 21 || p > d) return sum + h.bet * 2;
    return sum + (p === d ? h.bet : 0);
  }, 0);
}
export const staked = (s: State) => s.hands.reduce((t, h) => t + h.bet, 0);

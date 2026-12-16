// RIVAL Blackjack rules, pure: the caller supplies the cards in deal order (a freshly shuffled 6-deck shoe per round).
// Dealer stands on all 17s and peeks with an ace or ten up; blackjack pays 3:2; insurance pays 2:1 (offered on an ace);
// double on any first two cards, also after a split; split up to 4 hands; split aces get one card each and cannot be
// re-split; late surrender returns half the bet. House edge with basic strategy: RTP.main below (simulated, see tests).

export type Hand = { cards: number[]; bet: number; doubled?: boolean; done?: boolean; fromSplit?: boolean; surrendered?: boolean };
export type State = { hands: Hand[]; dealer: number[]; active: number; drawn: number; over: boolean; insurance?: 'offer' | 'taken' | 'declined' };
export type Draw = (k: number) => number; // k-th card of the round, 0–51

export const DECKS = 6, MAX_HANDS = 4;
export const rankOf = (c: number) => c % 13; // 0 = A, 1–9 = 2–10, 10 J, 11 Q, 12 K
export const suitOf = (c: number) => Math.floor(c / 13) % 4; // 0 ♠, 1 ♥, 2 ♦, 3 ♣
const valueOf = (c: number) => Math.min(rankOf(c) + 1, 10);
const red = (c: number) => suitOf(c) === 1 || suitOf(c) === 2;

/** Best total and whether an ace still counts as 11. */
export function total(cards: number[]) {
  let t = 0, aces = 0;
  for (const c of cards) { t += valueOf(c); if (rankOf(c) === 0) aces++; }
  const soft = aces > 0 && t + 10 <= 21;
  return { total: soft ? t + 10 : t, soft };
}
export const isBlackjack = (h: Hand) => !h.fromSplit && h.cards.length === 2 && total(h.cards).total === 21;
const dealerBJ = (s: State) => s.dealer.length === 2 && total(s.dealer).total === 21;

/** Dealer peek: ends the round on a dealer blackjack, or on a player blackjack. */
function peek(s: State) {
  const up = valueOf(s.dealer[0]);
  if ((dealerBJ(s) && (up === 1 || up === 10)) || isBlackjack(s.hands[0])) s.over = true;
  return s;
}

export function deal(draw: Draw): State {
  const s: State = { hands: [{ cards: [draw(0), draw(2)], bet: 1 }], dealer: [draw(1), draw(3)], active: 0, drawn: 4, over: false };
  if (rankOf(s.dealer[0]) === 0) { s.insurance = 'offer'; return s; } // decide on insurance before the peek
  return peek(s);
}

const open = (s: State) => !s.over && s.insurance !== 'offer';
export function canSplit(s: State) {
  const h = s.hands[s.active];
  return open(s) && s.hands.length < MAX_HANDS && h.cards.length === 2 && valueOf(h.cards[0]) === valueOf(h.cards[1]); // any two 10-value cards split too (K + 10)
}
export const canDouble = (s: State) => open(s) && s.hands[s.active].cards.length === 2 && !s.hands[s.active].done;
export const canSurrender = (s: State) => open(s) && s.hands.length === 1 && s.hands[0].cards.length === 2;

export type Action = 'hit' | 'stand' | 'double' | 'split' | 'surrender' | 'insure' | 'noinsure';

/** Applies one player action and returns the new state; extra stake (double, split) is in hand.bet. */
export function act(prev: State, action: Action, draw: Draw): State {
  if (prev.over) throw new Error('Round is over');
  const s: State = structuredClone(prev);
  if (s.insurance === 'offer') {
    if (action !== 'insure' && action !== 'noinsure') throw new Error('Take or decline insurance first');
    s.insurance = action === 'insure' ? 'taken' : 'declined';
    return peek(s);
  }
  if (action === 'insure' || action === 'noinsure') throw new Error('Insurance is only offered on a dealer ace');
  const h = s.hands[s.active];
  const next = () => draw(s.drawn++);
  if (action === 'split') {
    if (!canSplit(s)) throw new Error('Split two cards of the same value, up to 4 hands');
    const aces = rankOf(h.cards[0]) === 0;
    const pair: Hand[] = [{ cards: [h.cards[0], next()], bet: 1, fromSplit: true }, { cards: [h.cards[1], next()], bet: 1, fromSplit: true }];
    if (aces) pair.forEach(x => (x.done = true));
    s.hands.splice(s.active, 1, ...pair);
  } else if (action === 'double') {
    if (!canDouble(s)) throw new Error('Double only on your first two cards');
    h.bet = 2; h.doubled = true; h.cards.push(next()); h.done = true;
  } else if (action === 'surrender') {
    if (!canSurrender(s)) throw new Error('Surrender only as your first move');
    h.surrendered = true; h.done = true;
  } else if (action === 'hit') {
    h.cards.push(next());
  } else if (action === 'stand') {
    h.done = true;
  } else throw new Error('Unknown action');

  for (const x of s.hands) if (total(x.cards).total >= 21) x.done = true;
  const nextOpen = s.hands.findIndex(x => !x.done);
  if (nextOpen >= 0) { s.active = nextOpen; return s; }

  // Every hand finished: the dealer plays unless no hand is still live.
  if (s.hands.some(x => !x.surrendered && total(x.cards).total <= 21)) while (total(s.dealer).total < 17) s.dealer.push(next());
  s.over = true;
  return s;
}

/** Main-bet return in base bets, stake included: 0 = lost everything, 2.5 = blackjack, 0.5 = surrendered. */
export function payout(s: State) {
  const d = total(s.dealer).total, dbj = dealerBJ(s);
  return s.hands.reduce((sum, h) => {
    const p = total(h.cards).total;
    if (h.surrendered) return sum + h.bet / 2;
    if (isBlackjack(h)) return sum + (dbj ? h.bet : h.bet * 2.5);
    if (p > 21 || dbj) return sum;
    if (d > 21 || p > d) return sum + h.bet * 2;
    return sum + (p === d ? h.bet : 0);
  }, 0);
}
export const staked = (s: State) => s.hands.reduce((t, h) => t + h.bet, 0);
/** Insurance costs half the bet and returns 3× that (2:1 plus stake) on a dealer blackjack. */
export const insuranceWins = (s: State) => s.insurance === 'taken' && dealerBJ(s);

// ---- side bets, decided by the first three cards dealt (your two, the dealer's up card) ----

/** Perfect Pairs on your first two cards: total return per unit staked (0 = lost). Pays 24:1, 12:1, 6:1 (owner's table; the common one pays 25:1 for a perfect pair). */
export const PAIR_UP = { perfect: 25, colour: 13, mixed: 7 };
export function pairUp(a: number, b: number) {
  if (rankOf(a) !== rankOf(b)) return { name: '', pays: 0 };
  if (suitOf(a) === suitOf(b)) return { name: 'Perfect pair', pays: PAIR_UP.perfect };
  return red(a) === red(b) ? { name: 'Coloured pair', pays: PAIR_UP.colour } : { name: 'Mixed pair', pays: PAIR_UP.mixed };
}

/** 21+3 on your two cards plus the dealer's up card (poker hand of three). Aces run high or low (A-2-3, Q-K-A). */
export const TRIO = { suitedTrips: 101, straightFlush: 41, trips: 31, straight: 11, flush: 6 };
export function trio(a: number, b: number, c: number) {
  const r = [rankOf(a), rankOf(b), rankOf(c)].sort((x, y) => x - y);
  const flush = suitOf(a) === suitOf(b) && suitOf(b) === suitOf(c);
  const trips = r[0] === r[2];
  const straight = !trips && ((r[1] === r[0] + 1 && r[2] === r[1] + 1) || (r[0] === 0 && r[1] === 11 && r[2] === 12));
  if (trips && flush) return { name: 'Suited trips', pays: TRIO.suitedTrips };
  if (straight && flush) return { name: 'Straight flush', pays: TRIO.straightFlush };
  if (trips) return { name: 'Three of a kind', pays: TRIO.trips };
  if (straight) return { name: 'Straight', pays: TRIO.straight };
  if (flush) return { name: 'Flush', pays: TRIO.flush };
  return { name: '', pays: 0 };
}

/** Exact return of a side bet from a fresh 6-deck shoe, by counting every ordered draw of n cards. */
export function sideReturn(n: 2 | 3, pays: (c: number[]) => number) {
  let sum = 0, all = 0;
  for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) {
    const wb = DECKS * (DECKS - (a === b ? 1 : 0));
    if (n === 2) { sum += wb * pays([a, b]); all += wb; continue; }
    for (let c = 0; c < 52; c++) {
      const w = wb * (DECKS - (c === a ? 1 : 0) - (c === b ? 1 : 0));
      sum += w * pays([a, b, c]); all += w;
    }
  }
  return sum / all;
}

/** Return to player, shown on the game page. main: basic strategy, simulated in blackjack.test.ts; the rest exact. */
export const RTP = { main: 99.7, insurance: 92.6, pairUp: 92.3, trio: 95.4 };

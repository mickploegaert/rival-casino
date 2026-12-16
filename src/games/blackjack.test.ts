import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deal, act, payout, staked, total, canSplit, canDouble, canSurrender, rankOf, insuranceWins, pairUp, trio, sideReturn, RTP, type State, type Action } from './blackjack.ts';
import { floatStream } from './fair.ts';

// Cards by rank for hand-made decks: A=0, 2..10 = 1..9, K=12.
const deck = (...cards: number[]) => (k: number) => cards[k];
const A = 0, K = 12, NINE = 8, EIGHT = 7, SEVEN = 6, SIX = 5, FIVE = 4, TWO = 1;

test('blackjack pays 3:2 and ends the round; dealer blackjack beats 21 but pushes blackjack', () => {
  const bj = deal(deck(A, NINE, K, SEVEN)); // player A,K  dealer 9,7
  assert.equal(bj.over, true); assert.equal(payout(bj), 2.5);
  const both = act(deal(deck(A, A, K, K)), 'noinsure', deck(A, A, K, K)); // ace up: insurance first
  assert.equal(both.over, true); assert.equal(payout(both), 1);
  const dealerBJ = act(deal(deck(NINE, A, NINE, K)), 'noinsure', deck(NINE, A, NINE, K));
  assert.equal(dealerBJ.over, true); assert.equal(payout(dealerBJ), 0);
});

test('hit, bust, stand, dealer draws to 17 and stands on soft 17', () => {
  let s = deal(deck(K, SIX, SIX, A, K)); // player 16 vs dealer 6+A = soft 17
  s = act(s, 'stand', deck(K, SIX, SIX, A, K));
  assert.equal(total(s.dealer).total, 17); assert.equal(s.dealer.length, 2); assert.equal(payout(s), 0);
  const cards = [K, SIX, SIX, TWO, K, FIVE];
  s = act(deal(deck(...cards)), 'hit', deck(...cards)); // player 16+K = bust; dealer does not draw
  assert.equal(s.over, true); assert.equal(s.dealer.length, 2); assert.equal(payout(s), 0);
});

test('double takes one card and doubles the stake; split makes two hands', () => {
  const d = [FIVE, SIX, SIX, K, NINE, EIGHT]; // player 11, dealer 6+K=16
  let s = act(deal(deck(...d)), 'double', deck(...d)); // player 20, dealer draws 8 = bust
  assert.equal(staked(s), 2); assert.equal(s.hands[0].cards.length, 3); assert.equal(payout(s), 4);
  const p = [EIGHT, K, EIGHT, SEVEN, K, A, K]; // 8,8 vs 10,7
  s = deal(deck(...p)); assert.ok(canSplit(s));
  assert.ok(canSplit(deal(deck(K, SIX, 9, SEVEN))), 'K + 10 splits: same value'); // rank 9 = ten
  assert.ok(!canSplit(deal(deck(K, SIX, NINE, SEVEN))));
  s = act(s, 'split', deck(...p)); // hands 8+K=18, 8+A=19
  assert.equal(s.hands.length, 2); assert.ok(!canSplit(s)); assert.ok(!canSurrender(s));
  s = act(s, 'stand', deck(...p)); s = act(s, 'stand', deck(...p));
  assert.equal(s.over, true); assert.equal(staked(s), 2); assert.equal(payout(s), 4); // both beat 17
  assert.throws(() => act(s, 'hit', deck(...p)), /over/);
});

test('split aces get one card each and 21 after a split is not blackjack', () => {
  const p = [A, NINE, A, SEVEN, K, K, K]; // dealer 16 draws K and busts
  const s = act(deal(deck(...p)), 'split', deck(...p));
  assert.equal(s.over, true); assert.equal(payout(s), 4); // two 21s at 2× each, not 2.5×
});

test('pairs re-split up to four hands', () => {
  const p = [EIGHT, K, EIGHT, SEVEN, EIGHT, K, EIGHT, K, EIGHT, K, K, K, K, K];
  let s = deal(deck(...p));
  for (let n = 2; n <= 4; n++) { s = act(s, 'split', deck(...p)); assert.equal(s.hands.length, n); }
  assert.ok(!canSplit(s), 'no fifth hand');
});

test('insurance is offered on an ace and settles before the peek', () => {
  const p = [NINE, A, NINE, K]; // dealer blackjack under an ace
  let s = deal(deck(...p));
  assert.equal(s.insurance, 'offer'); assert.equal(s.over, false);
  assert.throws(() => act(s, 'hit', deck(...p)), /insurance/);
  s = act(s, 'insure', deck(...p));
  assert.equal(s.over, true); assert.ok(insuranceWins(s)); assert.equal(payout(s), 0);
  const q = [NINE, A, NINE, SEVEN, K];
  s = act(deal(deck(...q)), 'noinsure', deck(...q));
  assert.equal(s.over, false); assert.ok(!insuranceWins(s));
});

test('late surrender returns half the bet and the dealer does not draw', () => {
  const p = [K, K, SIX, SIX, K];
  const s = act(deal(deck(...p)), 'surrender', deck(...p));
  assert.equal(s.over, true); assert.equal(payout(s), 0.5); assert.equal(s.dealer.length, 2);
});

test('side bets: pairs by colour, trio hands, exact returns match the shown RTP', () => {
  assert.equal(pairUp(0, 13 * 1 + 0).name, 'Mixed pair'); // A♠ A♥
  assert.equal(pairUp(0, 13 * 3).name, 'Coloured pair'); // A♠ A♣
  assert.equal(pairUp(5, 5).name, 'Perfect pair');
  assert.equal(pairUp(5, 6).pays, 0);
  assert.equal(trio(0, 11, 12).name, 'Straight flush'); // A Q K of spades
  assert.equal(trio(0, 13 + 11, 12).name, 'Straight');
  assert.equal(trio(0, 1, 2).name, 'Straight flush');
  assert.equal(trio(4, 4, 4).name, 'Suited trips');
  assert.equal(trio(4, 17, 30).name, 'Three of a kind');
  assert.equal(trio(1, 5, 9).name, 'Flush');
  assert.equal(trio(1, 18, 35).pays, 0);
  const pair = sideReturn(2, ([a, b]) => pairUp(a, b).pays), tri = sideReturn(3, ([a, b, c]) => trio(a, b, c).pays);
  console.log('Perfect Pairs return', pair, '21+3 return', tri);
  assert.equal(Math.round(pair * 1000) / 10, RTP.pairUp);
  assert.equal(Math.round(tri * 1000) / 10, RTP.trio);
  const ins = sideReturn(2, ([hole]) => (Math.min(rankOf(hole) + 1, 10) === 10 ? 3 : 0)); // one ace already gone is ignored: shown as an approximation
  assert.ok(Math.abs(ins * 100 - RTP.insurance) < 1.5, `insurance ${ins}`);
});

// Basic strategy for these rules (6 decks, S17, DAS, late surrender, no insurance).
export function basic(s: State): Action {
  const h = s.hands[s.active]; const up = Math.min(rankOf(s.dealer[0]) + 1, 10) === 1 ? 11 : Math.min(rankOf(s.dealer[0]) + 1, 10);
  const { total: t, soft } = total(h.cards);
  if (canSplit(s)) {
    const r = Math.min(rankOf(h.cards[0]) + 1, 10);
    if (r === 1 || r === 8) return 'split';
    if ((r === 2 || r === 3 || r === 7) && up <= 7) return 'split';
    if (r === 6 && up <= 6) return 'split';
    if (r === 9 && up <= 9 && up !== 7) return 'split';
    if (r === 4 && (up === 5 || up === 6)) return 'split';
  }
  if (s.insurance === 'offer') return 'noinsure';
  if (canSurrender(s) && !soft && ((t === 16 && up >= 9 && !(rankOf(h.cards[0]) === 7 && rankOf(h.cards[1]) === 7)) || (t === 15 && up === 10))) return 'surrender';
  const dbl = canDouble(s);
  if (soft) {
    if (t >= 19) return t === 19 && up === 6 && dbl ? 'double' : 'stand';
    if (t === 18) return up >= 3 && up <= 6 && dbl ? 'double' : up <= 8 ? 'stand' : 'hit';
    if (dbl && ((t === 17 && up >= 3 && up <= 6) || (t >= 15 && up >= 4 && up <= 6) || (t >= 13 && up >= 5 && up <= 6))) return 'double';
    return 'hit';
  }
  if (t >= 17) return 'stand';
  if (t >= 13) return up <= 6 ? 'stand' : 'hit';
  if (t === 12) return up >= 4 && up <= 6 ? 'stand' : 'hit';
  if (t === 11) return dbl ? 'double' : 'hit';
  if (t === 10) return dbl && up <= 9 ? 'double' : 'hit';
  if (t === 9) return dbl && up >= 3 && up <= 6 ? 'double' : 'hit';
  return 'hit';
}

/** A lazily Fisher-Yates-shuffled 6-deck shoe, the same algorithm as fair.blackjackDeck. */
export function shoe(next: () => number) {
  const cards = Array.from({ length: 312 }, (_, i) => i % 52);
  let dealt = 0;
  return (k: number) => {
    while (dealt <= k) { const j = dealt + Math.floor(next() * (312 - dealt)); [cards[dealt], cards[j]] = [cards[j], cards[dealt]]; dealt++; }
    return cards[k];
  };
}

test('basic strategy returns about RTP.main over 300,000 seeded rounds', () => {
  let back = 0, staked_ = 0;
  for (let n = 0; n < 300_000; n++) {
    const it = floatStream({ serverSeed: 'c'.repeat(64), clientSeed: 'bj', nonce: n });
    const draw = shoe(() => it.next().value);
    let s = deal(draw);
    while (!s.over) s = act(s, basic(s), draw);
    back += payout(s); staked_ += staked(s);
  }
  const edge = (staked_ - back) / 300_000; // house edge per initial bet, the way blackjack is usually quoted
  console.log('blackjack house edge per initial bet', edge.toFixed(4));
  assert.ok(edge > -0.006 && edge < 0.014, `edge ${edge}`);
});

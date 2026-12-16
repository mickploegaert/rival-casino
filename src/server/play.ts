// Every single-player bet is decided and settled here, on the server, in one transaction.
// Shared Crash rounds live in crash.ts, player-versus-player duels in duels.ts.
import { db, tx, UserError } from './db.ts';
import { ledger, takeSeeds, assertCanPlay } from './account.ts';
import * as fair from '../games/fair.ts';
import { PLINKO_ROWS, PLINKO_RISKS, type Risk } from '../games/plinko-table.ts';
import * as bj from '../games/blackjack.ts';
import { announceWin } from './chat.ts';

export const GAMES = ['dice', 'limbo', 'plinko', 'duel', 'mines', 'towers', 'crash', 'blackjack', 'bullrun'] as const;
export type Game = (typeof GAMES)[number];
type Body = Record<string, unknown>;
export type Proof = { hash: string; clientSeed: string; nonce: number };
type Round = { id: number; user_id: number; game: Game; wager: number; state: string; seed_hash: string; client_seed: string; nonce: number; created_at: number };

const MIN_BET = 10; // 0.10 credits
const MAX_BET = 100_000_000; // 1,000,000 credits
const TOWER_DIFFS = Object.keys(fair.TOWER_DIFFS) as fair.TowerDiff[];

export function wagerOf(b: Body) {
  const w = b.wager;
  if (typeof w !== 'number' || !Number.isInteger(w) || w < MIN_BET || w > MAX_BET) throw new UserError('Bet between 0.10 and 1,000,000 credits');
  return w;
}
export function num(b: Body, key: string, min: number, max: number, int = false) {
  const v = b[key];
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new UserError(`${key} must be ${min}–${max}`);
  return v;
}
function oneOf<T>(b: Body, key: string, options: readonly T[], fallback: T): T {
  const v = b[key] ?? fallback;
  if (!options.includes(v as T)) throw new UserError(`${key} must be one of ${options.join(', ')}`);
  return v as T;
}
export const balanceOf = (userId: number) => (db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance;

/** Writes the bet record. The stake must already be taken; pays `won` into the ledger. Call inside tx. */
export function recordBet(userId: number, game: Game, wager: number, multiplier: number, detail: object, p: Proof, won = fair.payout(wager, multiplier)) {
  const balance = won ? ledger(userId, won, `${game} payout`) : balanceOf(userId);
  db.prepare('INSERT INTO bets (user_id, game, wager, payout, multiplier, detail, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(userId, game, wager, won, multiplier, JSON.stringify(detail), p.hash, p.clientSeed, p.nonce, Date.now());
  db.prepare('UPDATE users SET wagered = wagered + ? WHERE id = ?').run(wager, userId);
  announceWin(userId, game, wager, won, multiplier);
  return { balance, payout: won, multiplier, nonce: p.nonce };
}

function instant(userId: number, game: Game, b: Body) {
  const wager = wagerOf(b);
  const under = game === 'dice' && b.under === true;
  const target = game === 'dice' ? (under ? num(b, 'target', 2, 99) : num(b, 'target', 1, 98)) : game === 'limbo' ? num(b, 'target', 1.01, 1_000_000) : 0;
  const rows = game === 'plinko' ? oneOf(b, 'rows', PLINKO_ROWS, 8) : 8;
  const risk = game === 'plinko' ? oneOf<Risk>(b, 'risk', PLINKO_RISKS, 'medium') : 'medium';
  return tx(() => {
    assertCanPlay(userId);
    const s = takeSeeds(userId);
    ledger(userId, -wager, `${game} bet`);
    const p = { hash: s.hash, clientSeed: s.clientSeed, nonce: s.nonce };
    if (game === 'dice') { const r = fair.dice(s, target, under); return { ...r, ...recordBet(userId, game, wager, r.win ? r.multiplier : 0, { target, under, roll: r.roll }, p) }; }
    if (game === 'limbo') { const r = fair.limbo(s, target); return { ...r, ...recordBet(userId, game, wager, r.win ? r.multiplier : 0, { target, result: r.result }, p) }; }
    if (game === 'plinko') { const r = fair.plinko(s, rows, risk); return { ...r, ...recordBet(userId, game, wager, r.multiplier, { rows, risk, bucket: r.bucket }, p) }; }
    const r = fair.duel(s);
    return { ...r, ...recordBet(userId, game, wager, r.multiplier, { you: r.you, rival: r.rival }, p) };
  });
}

// ---- Rounds: Mines, Towers and Blackjack keep state between requests ----

const roundOf = (userId: number, game: Game) => db.prepare('SELECT * FROM rounds WHERE user_id = ? AND game = ?').get(userId, game) as Round | undefined;

function finish(r: Round, multiplier: number, detail: object) {
  db.prepare('DELETE FROM rounds WHERE id = ?').run(r.id);
  return { done: true, ...recordBet(r.user_id, r.game, r.wager, multiplier, detail, { hash: r.seed_hash, clientSeed: r.client_seed, nonce: r.nonce }) };
}

/** What the client may see of an open round: never the mines or traps. */
function view(r: Round) {
  const st = JSON.parse(r.state);
  if (r.game === 'blackjack') return bjView(r.wager, { side: { pair: 0, trio: 0 }, ins: 0, ...st } as BjRound);
  if (r.game === 'mines') return { wager: r.wager, count: st.count, revealed: st.revealed, multiplier: fair.minesMultiplier(st.count, st.revealed.length), next: fair.minesMultiplier(st.count, st.revealed.length + 1) };
  if (r.game === 'bullrun') return bullView(r, st, Date.now());
  const t = towerState(st);
  return { wager: r.wager, difficulty: t.diff, doors: t.cols, traps: t.traps, levels: t.bombs.length, level: t.picks.length, picks: t.picks,
    multiplier: fair.towersMultiplier(t.picks.length, t.cols, t.traps), next: fair.towersMultiplier(t.picks.length + 1, t.cols, t.traps) };
}
/** Rounds opened before difficulties existed stored one trap column per floor. */
function towerState(st: any) {
  if (typeof st.bombs[0] === 'number') { st.bombs = st.bombs.map((c: number) => [c]); st.traps = 1; st.diff = ({ 4: 'easy', 3: 'medium', 2: 'hard' } as Record<number, string>)[st.cols]; }
  return st as { diff: fair.TowerDiff; cols: number; traps: number; bombs: number[][]; picks: number[] };
}

function start(userId: number, game: 'mines' | 'towers', b: Body, now: number) {
  const wager = wagerOf(b);
  const count = game === 'mines' ? num(b, 'mines', 1, 24, true) : 0;
  const diff = game === 'towers' ? oneOf<fair.TowerDiff>(b, 'difficulty', TOWER_DIFFS, 'easy') : 'easy';
  const [cols, traps] = fair.TOWER_DIFFS[diff];
  return tx(() => {
    assertCanPlay(userId);
    if (roundOf(userId, game)) throw new UserError('Finish your open round first');
    const s = takeSeeds(userId);
    ledger(userId, -wager, `${game} bet`);
    const state = game === 'mines' ? { count, mines: fair.mines(s, count), revealed: [] } : { diff, cols, traps, bombs: fair.towers(s, cols, traps), picks: [] };
    db.prepare('INSERT INTO rounds (user_id, game, wager, state, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(userId, game, wager, JSON.stringify(state), s.hash, s.clientSeed, s.nonce, now);
    return { done: false, balance: balanceOf(userId), nonce: s.nonce, ...view(roundOf(userId, game)!) };
  });
}

function step(userId: number, game: 'mines' | 'towers', action: string, b: Body) {
  return tx(() => {
    const r = roundOf(userId, game);
    if (!r) throw new UserError('No open round');
    const st = JSON.parse(r.state);
    const save = () => { r.state = JSON.stringify(st); db.prepare('UPDATE rounds SET state = ? WHERE id = ?').run(r.state, r.id); return { done: false, ...view(r) }; };

    if (game === 'mines') {
      if (action === 'cashout') {
        if (!st.revealed.length) throw new UserError('Reveal a tile first');
        return { ...finish(r, fair.minesMultiplier(st.count, st.revealed.length), { mines: st.mines, revealed: st.revealed }), mines: st.mines };
      }
      const tile = num(b, 'tile', 0, 24, true);
      if (st.revealed.includes(tile)) throw new UserError('Already revealed');
      if (st.mines.includes(tile)) return { ...finish(r, 0, { mines: st.mines, revealed: [...st.revealed, tile] }), mines: st.mines, hit: tile };
      st.revealed.push(tile);
      if (st.revealed.length === 25 - st.count) return { ...finish(r, fair.minesMultiplier(st.count, st.revealed.length), { mines: st.mines, revealed: st.revealed }), mines: st.mines };
      return save();
    }

    const t = towerState(st);
    const detail = () => ({ difficulty: t.diff, doors: t.cols, bombs: t.bombs, picks: t.picks });
    if (action === 'cashout') {
      if (!t.picks.length) throw new UserError('Climb one level first');
      return { ...finish(r, fair.towersMultiplier(t.picks.length, t.cols, t.traps), detail()), bombs: t.bombs };
    }
    const col = num(b, 'col', 0, t.cols - 1, true);
    const level = t.picks.length;
    t.picks.push(col);
    if (t.bombs[level].includes(col)) return { ...finish(r, 0, detail()), bombs: t.bombs };
    if (t.picks.length === t.bombs.length) return { ...finish(r, fair.towersMultiplier(t.picks.length, t.cols, t.traps), detail()), bombs: t.bombs };
    return save();
  });
}

// ---- Bull Run: the price runs on the server clock; the client only sees ticks that have already happened ----

type BullState = { leverage: number; up: boolean; target: number; path: number[] };
const tickAt = (r: Round, now: number) => Math.min(fair.BULL_TICKS, Math.floor((now - r.created_at) / fair.BULL_TICK_MS));
function bullView(r: Round, st: BullState, now: number) {
  const t = tickAt(r, now);
  const live = fair.bullSettle(st.path, t, st.leverage, st.up);
  return { wager: r.wager, leverage: st.leverage, up: st.up, target: st.target, tick: t, ticks: fair.BULL_TICKS, tickMs: fair.BULL_TICK_MS, path: st.path.slice(0, t + 1), multiplier: live.multiplier };
}
/** Settles the round if it is already decided (bust, target or the last tick); `close` cashes out now. */
function bullCheck(r: Round, now: number, close: boolean) {
  const st = JSON.parse(r.state) as BullState;
  const t = tickAt(r, now);
  const res = fair.bullSettle(st.path, t, st.leverage, st.up, st.target);
  if (!(res.bust || res.hit || close || t >= fair.BULL_TICKS)) return { done: false, ...bullView(r, st, now) };
  const detail = { leverage: st.leverage, up: st.up, target: st.target, tick: res.tick, bust: res.bust, path: st.path.slice(0, res.tick + 1) };
  return { ...finish(r, res.multiplier, detail), ...detail, ticks: fair.BULL_TICKS, tickMs: fair.BULL_TICK_MS };
}
function bullrun(userId: number, b: Body, now: number) {
  if (b.action === 'start') {
    const wager = wagerOf(b);
    const leverage = num(b, 'leverage', 1, 1000, true);
    const up = oneOf(b, 'dir', ['up', 'down'] as const, 'up') === 'up';
    const target = b.target === undefined || b.target === 0 ? 0 : num(b, 'target', 1.01, fair.BULL_MAX);
    return tx(() => {
      assertCanPlay(userId);
      if (roundOf(userId, 'bullrun')) throw new UserError('Finish your open bet first');
      const s = takeSeeds(userId);
      ledger(userId, -wager, 'bullrun bet');
      const state: BullState = { leverage, up, target, path: fair.bullPath(s) };
      db.prepare('INSERT INTO rounds (user_id, game, wager, state, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(userId, 'bullrun', wager, JSON.stringify(state), s.hash, s.clientSeed, s.nonce, now);
      return { done: false, balance: balanceOf(userId), nonce: s.nonce, ...bullView(roundOf(userId, 'bullrun')!, state, now) };
    });
  }
  return tx(() => {
    const r = roundOf(userId, 'bullrun');
    if (!r) throw new UserError('No open bet');
    return bullCheck(r, now, b.action === 'cashout');
  });
}

type BjRound = { deck: number[]; game: bj.State; side: { pair: number; trio: number }; ins: number };

/** Side-bet results are known from the deal: your two cards and the dealer's up card. */
function bjSides(st: BjRound) {
  const pair = st.side.pair ? { stake: st.side.pair, ...bj.pairUp(st.deck[0], st.deck[2]) } : null;
  const trio = st.side.trio ? { stake: st.side.trio, ...bj.trio(st.deck[0], st.deck[2], st.deck[1]) } : null;
  return { pair, trio };
}

/** Blackjack as the player sees it: the hole card stays hidden until the round is over. */
function bjView(wager: number, st: BjRound) {
  const g = st.game;
  const dealer = g.over ? g.dealer : [g.dealer[0]];
  return {
    wager, over: g.over, active: g.active, dealer, dealerTotal: bj.total(dealer).total,
    hands: g.hands.map(h => ({ cards: h.cards, bet: h.bet, total: bj.total(h.cards).total, soft: bj.total(h.cards).soft, done: !!h.done, doubled: !!h.doubled, surrendered: !!h.surrendered })),
    canSplit: bj.canSplit(g), canDouble: bj.canDouble(g), canSurrender: bj.canSurrender(g),
    insurance: g.insurance ?? null, insured: st.ins, side: bjSides(st),
  };
}

const sideOf = (v: unknown) => {
  if (v === undefined || v === null || v === 0) return 0;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 10 || v > 100_000_000) throw new UserError('Side bets between 0.10 and 1,000,000 credits');
  return v;
};

function blackjack(userId: number, b: Body, now: number) {
  return tx(() => {
    let r = roundOf(userId, 'blackjack');
    if (b.action === 'start') {
      const wager = wagerOf(b), side = { pair: sideOf(b.pair), trio: sideOf(b.trio) };
      assertCanPlay(userId);
      if (r) throw new UserError('Finish your open hand first');
      const s = takeSeeds(userId);
      ledger(userId, -(wager + side.pair + side.trio), 'blackjack bet');
      const deck = fair.blackjackDeck(s);
      const round: BjRound = { deck, game: bj.deal(k => deck[k]), side, ins: 0 };
      db.prepare('INSERT INTO rounds (user_id, game, wager, state, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(userId, 'blackjack', wager, JSON.stringify(round), s.hash, s.clientSeed, s.nonce, now);
      r = roundOf(userId, 'blackjack')!;
    } else {
      if (!r) throw new UserError('No open hand');
      const st = JSON.parse(r.state) as BjRound;
      st.side ??= { pair: 0, trio: 0 }; st.ins ??= 0; // rounds opened before side bets existed
      const action = String(b.action) as bj.Action;
      if (!['hit', 'stand', 'double', 'split', 'surrender', 'insure', 'noinsure'].includes(action)) throw new UserError('Unknown action');
      if (action === 'double' && !bj.canDouble(st.game)) throw new UserError('Double only on your first two cards');
      if (action === 'split' && !bj.canSplit(st.game)) throw new UserError('Split a pair, up to 4 hands');
      if (action === 'surrender' && !bj.canSurrender(st.game)) throw new UserError('Surrender only as your first move');
      if ((action === 'insure' || action === 'noinsure') && st.game.insurance !== 'offer') throw new UserError('Insurance is not on offer');
      if (action === 'double' || action === 'split') ledger(userId, -r.wager, `blackjack ${action}`); // throws if short
      if (action === 'insure') { st.ins = Math.floor(r.wager / 2); ledger(userId, -st.ins, 'blackjack insurance'); }
      try { st.game = bj.act(st.game, action, k => st.deck[k]); } catch (e) { throw new UserError((e as Error).message); }
      r.state = JSON.stringify(st);
      db.prepare('UPDATE rounds SET state = ? WHERE id = ?').run(r.state, r.id);
    }
    const st = JSON.parse(r.state) as BjRound;
    st.side ??= { pair: 0, trio: 0 }; st.ins ??= 0;
    if (!st.game.over) return { done: false, balance: balanceOf(userId), nonce: r.nonce, ...bjView(r.wager, st) };
    const sides = bjSides(st);
    const stake = r.wager * bj.staked(st.game) + st.ins + st.side.pair + st.side.trio;
    const won = Math.floor(r.wager * bj.payout(st.game)) + (bj.insuranceWins(st.game) ? st.ins * 3 : 0)
      + (sides.pair ? sides.pair.stake * sides.pair.pays : 0) + (sides.trio ? sides.trio.stake * sides.trio.pays : 0);
    db.prepare('DELETE FROM rounds WHERE id = ?').run(r.id);
    const res = recordBet(userId, 'blackjack', stake, Math.floor((won / stake) * 100) / 100,
      { player: st.game.hands.map(h => h.cards), dealer: st.game.dealer, side: st.side, ins: st.ins }, { hash: r.seed_hash, clientSeed: r.client_seed, nonce: r.nonce }, won);
    return { done: true, ...res, ...bjView(r.wager, st) };
  });
}

export function play(userId: number, b: Body, now = Date.now()) {
  if (b.game === 'blackjack') return blackjack(userId, b, now);
  if (b.game === 'bullrun') return bullrun(userId, b, now);
  const game = b.game as Game;
  if (game === 'dice' || game === 'limbo' || game === 'plinko' || game === 'duel') return instant(userId, game, b);
  if (game !== 'mines' && game !== 'towers') throw new UserError('Unknown game');
  return b.action === 'start' ? start(userId, game, b, now) : step(userId, game, String(b.action), b);
}

/** The open Mines, Towers or Blackjack round, so a page reload resumes it. */
export function openRound(userId: number, game: Game) {
  const r = game === 'mines' || game === 'towers' || game === 'blackjack' || game === 'bullrun' ? roundOf(userId, game) : undefined;
  if (r?.game === 'bullrun') { const res = tx(() => bullCheck(r, Date.now(), false)); return res.done ? null : res; } // a finished run is settled, not resumed
  return r ? { done: false, ...view(r) } : null;
}

/** Feed of settled bets: one player's last 50, or everyone's latest 15 filtered by size ('big' = 10×+, 'high' = 100+ credit stakes). */
export function recentBets(userId?: number, filter: 'all' | 'big' | 'high' | 'wins' = 'all') {
  if (userId) return db.prepare('SELECT b.id, b.game, b.wager, b.payout, b.multiplier, b.detail, b.seed_hash, b.client_seed, b.nonce, b.created_at, u.name FROM bets b JOIN users u ON u.id = b.user_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 50').all(userId);
  const where = filter === 'big' ? 'b.multiplier >= 10' : filter === 'high' ? 'b.wager >= 10000' : filter === 'wins' ? 'b.payout > b.wager' : '1';
  return db.prepare(`SELECT b.id, b.game, b.wager, b.payout, b.multiplier, b.created_at, u.name, u.wagered + u.xp AS lvl FROM bets b JOIN users u ON u.id = b.user_id WHERE ${where} ORDER BY b.id DESC LIMIT 15`).all();
}

/** Ladder race: best multiplier each player hit this week, so skill with risk beats volume. */
export function leaders() {
  return db.prepare('SELECT u.name, u.wagered + u.xp AS lvl, MAX(b.multiplier) AS best, COUNT(*) AS bets FROM bets b JOIN users u ON u.id = b.user_id WHERE b.created_at > ? AND b.payout > 0 GROUP BY u.id ORDER BY best DESC LIMIT 10')
    .all(Date.now() - 7 * 86_400_000);
}

/** A player's own numbers: totals, per game, and the last 500 bets for charts. */
export function playerStats(userId: number) {
  const totals = db.prepare('SELECT COUNT(*) AS bets, COALESCE(SUM(wager), 0) AS wagered, COALESCE(SUM(payout), 0) AS paid, COALESCE(MAX(multiplier), 0) AS best, COALESCE(SUM(payout > wager), 0) AS wins FROM bets WHERE user_id = ?').get(userId);
  const games = db.prepare('SELECT game, COUNT(*) AS bets, SUM(wager) AS wagered, SUM(payout) AS paid, MAX(multiplier) AS best, SUM(payout > wager) AS wins FROM bets WHERE user_id = ? GROUP BY game ORDER BY wagered DESC').all(userId);
  const recent = (db.prepare('SELECT id, game, wager, payout, created_at FROM bets WHERE user_id = ? ORDER BY id DESC LIMIT 500').all(userId) as object[]).reverse();
  return { totals, games, recent };
}

/** The games a player played most recently, newest first, for "Continue playing". */
export function recentGames(userId: number) {
  return (db.prepare('SELECT game FROM bets WHERE user_id = ? GROUP BY game ORDER BY MAX(id) DESC LIMIT 5').all(userId) as { game: string }[]).map(r => r.game);
}

/** Bull Run side panel: open positions (side and leverage only, the path stays secret) and the latest results. */
export function bullFeed(now = Date.now()) {
  type O = { wager: number; state: string; created_at: number; name: string };
  type B = { id: number; wager: number; payout: number; multiplier: number; detail: string; name: string };
  const open = (db.prepare("SELECT r.wager, r.state, r.created_at, u.name FROM rounds r JOIN users u ON u.id = r.user_id WHERE r.game = 'bullrun' AND r.created_at > ? ORDER BY r.id DESC LIMIT 15")
    .all(now - fair.BULL_TICKS * fair.BULL_TICK_MS) as O[]).map(o => { const st = JSON.parse(o.state) as { leverage: number; up: boolean }; return { name: o.name, wager: o.wager, leverage: st.leverage, up: st.up }; });
  const done = (db.prepare("SELECT b.id, b.wager, b.payout, b.multiplier, b.detail, u.name FROM bets b JOIN users u ON u.id = b.user_id WHERE b.game = 'bullrun' ORDER BY b.id DESC LIMIT 15").all() as B[])
    .map(b => { const d = JSON.parse(b.detail) as { leverage: number; up: boolean; bust: boolean }; return { id: b.id, name: b.name, wager: b.wager, payout: b.payout, multiplier: b.multiplier, leverage: d.leverage, up: d.up, bust: d.bust }; });
  return { open, done };
}

/** Public player card for chat and leaderboards: level, best win and favourite game. Nothing private. */
export function publicProfile(name: unknown, viewerId?: number) {
  const u = db.prepare('SELECT id, name, wagered + xp AS lvl, avatar_at, created_at FROM users WHERE name = ?').get(String(name ?? '').slice(0, 32)) as
    { id: number; name: string; lvl: number; avatar_at: number; created_at: number } | undefined;
  if (!u) throw new UserError('No player with that name');
  const t = db.prepare('SELECT COUNT(*) AS bets, COALESCE(SUM(wager), 0) AS wagered, COALESCE(SUM(payout > wager), 0) AS wins FROM bets WHERE user_id = ?').get(u.id) as { bets: number; wagered: number; wins: number };
  const best = db.prepare('SELECT game, payout, multiplier FROM bets WHERE user_id = ? AND payout > wager ORDER BY payout - wager DESC LIMIT 1').get(u.id) as { game: string; payout: number; multiplier: number } | undefined;
  const fav = db.prepare('SELECT game, COUNT(*) AS n FROM bets WHERE user_id = ? GROUP BY game ORDER BY n DESC LIMIT 1').get(u.id) as { game: string; n: number } | undefined;
  const following = viewerId ? !!db.prepare('SELECT 1 FROM follows WHERE user_id = ? AND target_id = ?').get(viewerId, u.id) : false;
  return { name: u.name, levelUnits: u.lvl, avatar: u.avatar_at ? `/api/avatar/${u.id}?v=${u.avatar_at}` : null, joined: u.created_at, ...t, best: best ?? null, favourite: fav ?? null, following, self: viewerId === u.id };
}

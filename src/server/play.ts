// Every bet is decided and settled here, on the server, in one transaction.
import { db, tx, UserError } from './db.ts';
import { ledger, takeSeeds } from './account.ts';
import * as fair from '../games/fair.ts';

export const GAMES = ['dice', 'limbo', 'plinko', 'duel', 'mines', 'towers', 'crash'] as const;
export type Game = (typeof GAMES)[number];
type Body = Record<string, unknown>;
type Proof = { hash: string; clientSeed: string; nonce: number };
type Round = { id: number; user_id: number; game: Game; wager: number; state: string; seed_hash: string; client_seed: string; nonce: number };

const MIN_BET = 10; // 0.10 credits
const MAX_BET = 100_000_000; // 1,000,000 credits

function wagerOf(b: Body) {
  const w = b.wager;
  if (typeof w !== 'number' || !Number.isInteger(w) || w < MIN_BET || w > MAX_BET) throw new UserError('Bet between 0.10 and 1,000,000 credits');
  return w;
}
function num(b: Body, key: string, min: number, max: number, int = false) {
  const v = b[key];
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new UserError(`${key} must be ${min}–${max}`);
  return v;
}
const balanceOf = (userId: number) => (db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance;

function settle(userId: number, game: Game, wager: number, multiplier: number, detail: object, p: Proof) {
  const won = fair.payout(wager, multiplier);
  const balance = won ? ledger(userId, won, `${game} payout`) : balanceOf(userId);
  db.prepare('INSERT INTO bets (user_id, game, wager, payout, multiplier, detail, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(userId, game, wager, won, multiplier, JSON.stringify(detail), p.hash, p.clientSeed, p.nonce, Date.now());
  return { balance, payout: won, multiplier, nonce: p.nonce };
}

function instant(userId: number, game: Game, b: Body) {
  const wager = wagerOf(b);
  const params =
    game === 'dice' ? { target: num(b, 'target', 1, 98) } :
    game === 'limbo' ? { target: num(b, 'target', 1.01, 1_000_000) } : {};
  return tx(() => {
    const s = takeSeeds(userId);
    ledger(userId, -wager, `${game} bet`);
    const p = { hash: s.hash, clientSeed: s.clientSeed, nonce: s.nonce };
    if (game === 'dice') { const r = fair.dice(s, params.target!); return { ...r, ...settle(userId, game, wager, r.win ? r.multiplier : 0, { ...params, roll: r.roll }, p) }; }
    if (game === 'limbo') { const r = fair.limbo(s, params.target!); return { ...r, ...settle(userId, game, wager, r.win ? r.multiplier : 0, { ...params, result: r.result }, p) }; }
    if (game === 'plinko') { const r = fair.plinko(s); return { ...r, ...settle(userId, game, wager, r.multiplier, { bucket: r.bucket }, p) }; }
    const r = fair.duel(s);
    return { ...r, ...settle(userId, game, wager, r.multiplier, { you: r.you, rival: r.rival }, p) };
  });
}

// ---- Rounds: Mines, Towers, Crash keep state between requests ----

const roundOf = (userId: number, game: Game) => db.prepare('SELECT * FROM rounds WHERE user_id = ? AND game = ?').get(userId, game) as Round | undefined;

function finish(r: Round, multiplier: number, detail: object) {
  db.prepare('DELETE FROM rounds WHERE id = ?').run(r.id);
  return { done: true, ...settle(r.user_id, r.game, r.wager, multiplier, detail, { hash: r.seed_hash, clientSeed: r.client_seed, nonce: r.nonce }) };
}

/** What the client may see of an open round: never the mines, bombs or crash point. */
function view(r: Round, now: number) {
  const st = JSON.parse(r.state);
  if (r.game === 'mines') return { wager: r.wager, count: st.count, revealed: st.revealed, multiplier: fair.minesMultiplier(st.count, st.revealed.length), next: fair.minesMultiplier(st.count, st.revealed.length + 1) };
  if (r.game === 'towers') return { wager: r.wager, level: st.picks.length, picks: st.picks, multiplier: fair.towersMultiplier(st.picks.length), next: fair.towersMultiplier(st.picks.length + 1) };
  return { wager: r.wager, auto: st.auto, elapsed: now - st.startedAt };
}

/** Crash resolves by server time: auto cash-out first, else bust once the curve passes the crash point. */
function crashCheck(r: Round, now: number, cashout: boolean) {
  const st = JSON.parse(r.state);
  const elapsed = now - st.startedAt;
  if (st.auto && st.auto <= st.point && elapsed >= fair.crashTime(st.auto)) return finish(r, st.auto, { point: st.point, cashedAt: st.auto });
  if (elapsed >= fair.crashTime(st.point)) return { ...finish(r, 0, { point: st.point }), point: st.point };
  if (cashout) { const m = fair.crashAt(elapsed); return { ...finish(r, m, { point: st.point, cashedAt: m }), point: st.point }; }
  return { done: false, ...view(r, now) };
}

function start(userId: number, game: Game, b: Body, now: number) {
  const wager = wagerOf(b);
  const count = game === 'mines' ? num(b, 'mines', 1, 24, true) : 0;
  const auto = game === 'crash' && b.auto != null ? num(b, 'auto', 1.01, 1_000_000) : null;
  return tx(() => {
    if (roundOf(userId, game)) throw new UserError('Finish your open round first');
    const s = takeSeeds(userId);
    ledger(userId, -wager, `${game} bet`);
    const state =
      game === 'mines' ? { count, mines: fair.mines(s, count), revealed: [] } :
      game === 'towers' ? { bombs: fair.towers(s), picks: [] } :
      { point: fair.crash(s), auto, startedAt: now };
    db.prepare('INSERT INTO rounds (user_id, game, wager, state, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(userId, game, wager, JSON.stringify(state), s.hash, s.clientSeed, s.nonce, now);
    const r = roundOf(userId, game)!;
    return { done: false, balance: balanceOf(userId), nonce: s.nonce, ...view(r, now) };
  });
}

function step(userId: number, game: Game, action: string, b: Body, now: number) {
  return tx(() => {
    const r = roundOf(userId, game);
    if (!r) throw new UserError('No open round');
    const st = JSON.parse(r.state);
    const save = () => db.prepare('UPDATE rounds SET state = ? WHERE id = ?').run(JSON.stringify(st), r.id);

    if (game === 'crash') return crashCheck(r, now, action === 'cashout');

    if (game === 'mines') {
      if (action === 'cashout') {
        if (!st.revealed.length) throw new UserError('Reveal a tile first');
        return finish(r, fair.minesMultiplier(st.count, st.revealed.length), { mines: st.mines, revealed: st.revealed });
      }
      const tile = num(b, 'tile', 0, 24, true);
      if (st.revealed.includes(tile)) throw new UserError('Already revealed');
      if (st.mines.includes(tile)) return { ...finish(r, 0, { mines: st.mines, revealed: [...st.revealed, tile] }), mines: st.mines, hit: tile };
      st.revealed.push(tile);
      if (st.revealed.length === 25 - st.count) return { ...finish(r, fair.minesMultiplier(st.count, st.revealed.length), { mines: st.mines, revealed: st.revealed }), mines: st.mines };
      save();
      return { done: false, ...view({ ...r, state: JSON.stringify(st) }, now) };
    }

    // towers
    if (action === 'cashout') {
      if (!st.picks.length) throw new UserError('Climb one level first');
      return { ...finish(r, fair.towersMultiplier(st.picks.length), { bombs: st.bombs, picks: st.picks }), bombs: st.bombs };
    }
    const col = num(b, 'col', 0, 3, true);
    const level = st.picks.length;
    st.picks.push(col);
    if (st.bombs[level] === col) return { ...finish(r, 0, { bombs: st.bombs, picks: st.picks }), bombs: st.bombs };
    if (st.picks.length === st.bombs.length) return { ...finish(r, fair.towersMultiplier(st.picks.length), { bombs: st.bombs, picks: st.picks }), bombs: st.bombs };
    save();
    return { done: false, ...view({ ...r, state: JSON.stringify(st) }, now) };
  });
}

export function play(userId: number, b: Body, now = Date.now()) {
  const game = b.game as Game;
  if (!GAMES.includes(game)) throw new UserError('Unknown game');
  if (game === 'dice' || game === 'limbo' || game === 'plinko' || game === 'duel') return instant(userId, game, b);
  return b.action === 'start' ? start(userId, game, b, now) : step(userId, game, String(b.action), b, now);
}

/** The open round for a game, so a page reload resumes it. Crash rounds may resolve here. */
export function openRound(userId: number, game: Game, now = Date.now()) {
  const r = roundOf(userId, game);
  if (!r) return null;
  if (game === 'crash') { const res = tx(() => crashCheck(r, now, false)); return res.done ? null : res; }
  return { done: false, ...view(r, now) };
}

export function recentBets(userId?: number) {
  const rows = userId
    ? db.prepare('SELECT b.id, b.game, b.wager, b.payout, b.multiplier, b.detail, b.seed_hash, b.client_seed, b.nonce, b.created_at, u.name FROM bets b JOIN users u ON u.id = b.user_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 50').all(userId)
    : db.prepare('SELECT b.id, b.game, b.wager, b.payout, b.multiplier, b.created_at, u.name FROM bets b JOIN users u ON u.id = b.user_id ORDER BY b.id DESC LIMIT 12').all();
  return rows;
}

export function leaders() {
  return db.prepare("SELECT u.name, MAX(b.multiplier) AS best, COUNT(*) AS bets FROM bets b JOIN users u ON u.id = b.user_id WHERE b.created_at > ? AND b.payout > 0 GROUP BY u.id ORDER BY best DESC LIMIT 5")
    .all(Date.now() - 7 * 86_400_000);
}

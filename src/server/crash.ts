// Shared Crash: one round for every player. The crash point's seed is committed (hash shown)
// before betting opens and revealed when the round ends. Cash-outs are timed by the server clock.
import { db, tx, UserError } from './db.ts';
import { ledger, assertCanPlay } from './account.ts';
import { recordBet, wagerOf, num } from './play.ts';
import * as fair from '../games/fair.ts';

export const BET_MS = 7000; // betting window before take-off
export const PAUSE_MS = 3000; // after a crash, before the next window
const SALT = 'rival-crash'; // public; the per-round seed is secret until the round ends

type Bet = { userId: number; name: string; avatar: string | null; lvl: number; wager: number; auto: number | null; cashedAt?: number; payout?: number };
type Phase = 'betting' | 'running' | 'crashed';
type State = { id: number; seed: string; hash: string; point: number; phase: Phase; opensAt: number; startedAt: number; endedAt: number; bets: Map<number, Bet>; history: { id: number; point: number }[] };

export const roundPoint = (seed: string, id: number) => fair.crash({ serverSeed: seed, clientSeed: SALT, nonce: id });

function newRound(now: number, history: State['history']): State {
  const seed = fair.newServerSeed();
  const hash = fair.hashSeed(seed);
  const { id } = db.prepare('INSERT INTO crash_rounds (seed, hash, point) VALUES (?, ?, 0) RETURNING id').get(seed, hash) as { id: number };
  const point = roundPoint(seed, id);
  db.prepare('UPDATE crash_rounds SET point = ? WHERE id = ?').run(point, id);
  return { id, seed, hash, point, phase: 'betting', opensAt: now, startedAt: now + BET_MS, endedAt: 0, bets: new Map(), history };
}

/** A restart loses the in-memory round: refund every stake that was never settled. */
function recover() {
  tx(() => {
    const open = db.prepare('SELECT b.id, b.user_id, b.wager FROM crash_bets b JOIN crash_rounds r ON r.id = b.round_id WHERE r.ended_at IS NULL AND b.payout IS NULL').all() as { id: number; user_id: number; wager: number }[];
    for (const b of open) { ledger(b.user_id, b.wager, 'crash void refund'); db.prepare('UPDATE crash_bets SET payout = ? WHERE id = ?').run(b.wager, b.id); }
    db.prepare('UPDATE crash_rounds SET ended_at = ?, void = 1 WHERE ended_at IS NULL').run(Date.now());
    // Single-player crash rounds from the first prototype: refund and close.
    for (const r of db.prepare("SELECT id, user_id, wager FROM rounds WHERE game = 'crash'").all() as { id: number; user_id: number; wager: number }[]) {
      ledger(r.user_id, r.wager, 'crash void refund');
      db.prepare('DELETE FROM rounds WHERE id = ?').run(r.id);
    }
  });
  return (db.prepare('SELECT id, point FROM crash_rounds WHERE void = 0 AND ended_at IS NOT NULL ORDER BY id DESC LIMIT 20').all() as { id: number; point: number }[]);
}

const g = globalThis as { __rivalCrash?: State; __rivalCrashLoop?: ReturnType<typeof setInterval> };
const state = (now = Date.now()) => (g.__rivalCrash ??= newRound(now, recover()));
const proof = (s: State) => ({ hash: s.hash, clientSeed: SALT, nonce: s.id });

function cashOutBet(s: State, bet: Bet, at: number) {
  const won = fair.payout(bet.wager, at);
  tx(() => {
    db.prepare('UPDATE crash_bets SET cashed_at = ?, payout = ? WHERE round_id = ? AND user_id = ?').run(at, won, s.id, bet.userId);
    recordBet(bet.userId, 'crash', bet.wager, at, { round: s.id, cashedAt: at }, proof(s), won);
  });
  bet.cashedAt = at;
  bet.payout = won;
}

/** Advances the round to `now`. Runs every 50 ms in the server; tests call it directly. */
export function tick(now = Date.now()) {
  const s = state(now);
  if (s.phase === 'betting' && now >= s.startedAt) s.phase = 'running';
  if (s.phase === 'running') {
    const elapsed = now - s.startedAt;
    for (const bet of s.bets.values())
      if (bet.cashedAt === undefined && bet.auto && bet.auto < s.point && elapsed >= fair.crashTime(bet.auto)) cashOutBet(s, bet, bet.auto);
    if (elapsed >= fair.crashTime(s.point)) {
      s.phase = 'crashed';
      s.endedAt = now;
      tx(() => {
        for (const bet of s.bets.values()) if (bet.cashedAt === undefined) {
          bet.payout = 0;
          db.prepare('UPDATE crash_bets SET payout = 0 WHERE round_id = ? AND user_id = ?').run(s.id, bet.userId);
          recordBet(bet.userId, 'crash', bet.wager, 0, { round: s.id, point: s.point }, proof(s), 0);
        }
        db.prepare('UPDATE crash_rounds SET started_at = ?, ended_at = ? WHERE id = ?').run(s.startedAt, now, s.id);
      });
      s.history = [{ id: s.id, point: s.point }, ...s.history].slice(0, 20);
    }
  }
  if (s.phase === 'crashed' && now >= s.endedAt + PAUSE_MS) g.__rivalCrash = newRound(now, s.history);
}

export function startLoop() {
  g.__rivalCrashLoop ??= setInterval(() => { try { tick(); } catch (e) { console.error('crash tick', e); } }, 50);
}

export function placeBet(userId: number, name: string, b: Record<string, unknown>, now = Date.now()) {
  const wager = wagerOf(b);
  const auto = b.auto == null ? null : num(b, 'auto', 1.01, 1_000_000);
  tick(now);
  const s = state(now);
  if (s.phase !== 'betting') throw new UserError('Bets open again after this round');
  if (s.bets.has(userId)) throw new UserError('You already have a bet in this round');
  const balance = tx(() => {
    assertCanPlay(userId, now);
    const bal = ledger(userId, -wager, 'crash bet');
    db.prepare('INSERT INTO crash_bets (round_id, user_id, wager, auto) VALUES (?, ?, ?, ?)').run(s.id, userId, wager, auto);
    return bal;
  });
  const u = db.prepare('SELECT avatar_at, wagered + xp AS lvl FROM users WHERE id = ?').get(userId) as { avatar_at: number | null; lvl: number } | undefined;
  s.bets.set(userId, { userId, name, avatar: u?.avatar_at ? `/api/avatar/${userId}?v=${u.avatar_at}` : null, lvl: u?.lvl ?? 0, wager, auto });
  return { balance, round: s.id };
}

export function cashOut(userId: number, now = Date.now()) {
  tick(now);
  const s = state(now);
  const bet = s.bets.get(userId);
  if (!bet || bet.cashedAt !== undefined || bet.payout !== undefined) throw new UserError('No active bet');
  if (s.phase !== 'running') throw new UserError(s.phase === 'betting' ? 'The round has not started' : 'Too late, it crashed');
  cashOutBet(s, bet, fair.crashAt(now - s.startedAt));
  return { cashedAt: bet.cashedAt, payout: bet.payout, balance: (db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance };
}

/** Everything a client may see right now. The seed and point appear only once the round has crashed. */
export function snapshot(now = Date.now()) {
  tick(now);
  const s = state(now);
  return {
    id: s.id, hash: s.hash, phase: s.phase, now,
    startsIn: Math.max(0, s.startedAt - now),
    elapsed: s.phase === 'betting' ? 0 : (s.phase === 'crashed' ? s.endedAt : now) - s.startedAt,
    ...(s.phase === 'crashed' ? { point: s.point, seed: s.seed } : {}),
    bets: [...s.bets.values()].sort((a, b) => b.wager - a.wager).map(b => ({ name: b.name, avatar: b.avatar, lvl: b.lvl, wager: b.wager, cashedAt: b.cashedAt ?? null, payout: b.payout ?? null })),
    history: s.history,
  };
}

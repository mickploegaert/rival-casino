import { randomBytes } from 'node:crypto';
import { db, tx, UserError } from './db.ts';
import { newServerSeed, hashSeed } from '../games/fair.ts';

export const START_BALANCE = 1_000_000; // 10,000.00 credits
export const REFILL_BELOW = 10_000; // 100.00 credits
const REFILL_EVERY = 10 * 60_000;

export type User = { id: number; name: string; balance: number; client_seed: string; nonce: number; refilled_at: number };

/** Moves credits and writes the ledger row. Throws if the balance would go negative. */
export function ledger(userId: number, amount: number, reason: string): number {
  const r = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ? AND balance + ? >= 0 RETURNING balance')
    .get(amount, userId, amount) as { balance: number } | undefined;
  if (!r) throw new UserError('Not enough credits');
  db.prepare('INSERT INTO ledger (user_id, amount, balance_after, reason, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, amount, r.balance, reason, Date.now());
  return r.balance;
}

function newSeed(userId: number) {
  const seed = newServerSeed();
  db.prepare('INSERT INTO seeds (user_id, seed, hash) VALUES (?, ?, ?)').run(userId, seed, hashSeed(seed));
}

const randomClientSeed = () => randomBytes(6).toString('hex');

export function createAccount(name: unknown): string {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_.]{3,16}$/.test(name))
    throw new UserError('Use 3–16 letters, numbers, dots or underscores');
  return tx(() => {
    if (db.prepare('SELECT 1 FROM users WHERE name = ?').get(name)) throw new UserError('That name is taken');
    const { id } = db.prepare('INSERT INTO users (name, balance, client_seed, created_at) VALUES (?, 0, ?, ?) RETURNING id')
      .get(name, randomClientSeed(), Date.now()) as { id: number };
    ledger(id, START_BALANCE, 'welcome');
    newSeed(id);
    const token = randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, id, Date.now());
    return token;
  });
}

export function userByToken(token: string | undefined): User | null {
  if (!token) return null;
  return (db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token) as User) ?? null;
}

export function activeSeedHash(userId: number): string {
  return (db.prepare('SELECT hash FROM seeds WHERE user_id = ? AND revealed_at IS NULL').get(userId) as { hash: string }).hash;
}

/** Seeds for the next bet; advances the nonce. Call inside tx. */
export function takeSeeds(userId: number) {
  const u = db.prepare('UPDATE users SET nonce = nonce + 1 WHERE id = ? RETURNING nonce, client_seed').get(userId) as { nonce: number; client_seed: string };
  const s = db.prepare('SELECT seed, hash FROM seeds WHERE user_id = ? AND revealed_at IS NULL').get(userId) as { seed: string; hash: string };
  return { serverSeed: s.seed, hash: s.hash, clientSeed: u.client_seed, nonce: u.nonce - 1 };
}

/** Reveals the current server seed and starts a new pair. */
export function rotateSeeds(userId: number, clientSeed: unknown) {
  const cs = clientSeed === undefined || clientSeed === '' ? randomClientSeed() : clientSeed;
  if (typeof cs !== 'string' || !/^[\w-]{1,32}$/.test(cs)) throw new UserError('Client seed: 1–32 letters, numbers, - or _');
  tx(() => {
    if (db.prepare('SELECT 1 FROM rounds WHERE user_id = ?').get(userId)) throw new UserError('Finish your open round before changing seeds');
    db.prepare('UPDATE seeds SET revealed_at = ? WHERE user_id = ? AND revealed_at IS NULL').run(Date.now(), userId);
    newSeed(userId);
    db.prepare('UPDATE users SET client_seed = ?, nonce = 0 WHERE id = ?').run(cs, userId);
  });
}

export function revealedSeeds(userId: number) {
  return db.prepare('SELECT seed, hash, revealed_at FROM seeds WHERE user_id = ? AND revealed_at IS NOT NULL ORDER BY id DESC LIMIT 20').all(userId);
}

export function refill(userId: number, now = Date.now()) {
  return tx(() => {
    const u = db.prepare('SELECT balance, refilled_at FROM users WHERE id = ?').get(userId) as Pick<User, 'balance' | 'refilled_at'>;
    if (u.balance >= REFILL_BELOW) throw new UserError('Refills unlock below 100 credits');
    if (now - u.refilled_at < REFILL_EVERY) throw new UserError('One refill every 10 minutes');
    db.prepare('UPDATE users SET refilled_at = ? WHERE id = ?').run(now, userId);
    return ledger(userId, START_BALANCE - u.balance, 'refill');
  });
}

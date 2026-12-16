import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, tx, UserError } from './db.ts';
import { newServerSeed, hashSeed } from '../games/fair.ts';

export const START_BALANCE = 1_000_000; // 10,000.00 credits

const SESSION_DAYS = 30;
export const BREAKS = [24, 168, 720]; // hours: a day, a week, a month

export type User = { id: number; name: string; balance: number; client_seed: string; nonce: number; refilled_at: number; password_hash: string | null; paused_until: number; wagered: number; xp: number; avatar_at: number; raked: number; chest_day: number; muted_until: number; chest_streak: number; level_claimed: number; weekly_day: number };

// Passwords: scrypt with a per-user salt, compared in constant time.
const hashPassword = (pw: string, salt = randomBytes(16).toString('hex')) => `scrypt:${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
function passwordMatches(pw: string, stored: string | null) {
  if (!stored) return false;
  const [, salt, hex] = stored.split(':');
  const a = Buffer.from(hashPassword(pw, salt).split(':')[2], 'hex'), b = Buffer.from(hex, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
function checkPassword(pw: unknown): string {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) throw new UserError('Password: at least 8 characters');
  return pw;
}
function newSession(userId: number) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, Date.now());
  return token;
}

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

export function createAccount(name: unknown, password: unknown): string {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_.]{3,16}$/.test(name))
    throw new UserError('Use 3–16 letters, numbers, dots or underscores');
  const hash = hashPassword(checkPassword(password));
  return tx(() => {
    if (db.prepare('SELECT 1 FROM users WHERE name = ?').get(name)) throw new UserError('That name is taken');
    const { id } = db.prepare('INSERT INTO users (name, balance, client_seed, password_hash, created_at) VALUES (?, 0, ?, ?, ?) RETURNING id')
      .get(name, randomClientSeed(), hash, Date.now()) as { id: number };
    ledger(id, START_BALANCE, 'welcome');
    newSeed(id);
    return newSession(id);
  });
}

// shortcut: per-process memory; move to the database when running several instances.
const failures = new Map<string, number[]>();
export function login(name: unknown, password: unknown): string {
  if (typeof name !== 'string' || typeof password !== 'string') throw new UserError('Enter your name and password');
  const key = name.toLowerCase(), now = Date.now();
  const recent = (failures.get(key) ?? []).filter(t => now - t < 60_000);
  if (recent.length >= 5) throw new UserError('Too many attempts. Try again in a minute');
  const u = db.prepare('SELECT id, password_hash FROM users WHERE name = ?').get(name) as { id: number; password_hash: string | null } | undefined;
  if (!u || !passwordMatches(password, u.password_hash)) {
    failures.set(key, [...recent, now]);
    throw new UserError('Name or password is wrong');
  }
  failures.delete(key);
  return newSession(u.id);
}

export const logout = (token: string | undefined) => { if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token); };

/** Guest accounts from before sign-in existed add a password here. */
export function setPassword(userId: number, password: unknown) {
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(checkPassword(password)), userId);
}

/** Responsible play: blocks all betting until the break ends. It cannot be shortened. */
const AVATAR_TYPES: Record<string, (b: Buffer) => boolean> = {
  'image/png': b => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  'image/jpeg': b => b[0] === 0xff && b[1] === 0xd8,
  'image/webp': b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};
/** Profile picture as a data URL (the browser shrinks it first), or null to remove it. Max 100 KB, checked by file signature. */
export function setAvatar(userId: number, dataUrl: unknown, now = Date.now()) {
  if (dataUrl === null) {
    db.prepare('DELETE FROM avatars WHERE user_id = ?').run(userId);
    db.prepare('UPDATE users SET avatar_at = 0 WHERE id = ?').run(userId);
    return 0;
  }
  const m = typeof dataUrl === 'string' ? dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
  if (!m) throw new UserError('Use a PNG, JPEG or WebP picture');
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > 100_000) throw new UserError('That picture is too big');
  if (!AVATAR_TYPES[m[1]](bytes)) throw new UserError('That file is not a real picture');
  db.prepare('INSERT INTO avatars (user_id, type, data) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET type = excluded.type, data = excluded.data').run(userId, m[1], bytes);
  db.prepare('UPDATE users SET avatar_at = ? WHERE id = ?').run(now, userId);
  return now;
}
export const avatarOf = (userId: number) => db.prepare('SELECT type, data FROM avatars WHERE user_id = ?').get(userId) as { type: string; data: Uint8Array } | undefined;

export function takeBreak(userId: number, hours: unknown, now = Date.now()) {
  if (!BREAKS.includes(hours as number)) throw new UserError('Choose a day, a week or a month');
  const until = now + (hours as number) * 3_600_000;
  db.prepare('UPDATE users SET paused_until = MAX(paused_until, ?) WHERE id = ?').run(until, userId);
  return until;
}

/** Throws if the player is on a break. Call before taking any stake. */
export function assertCanPlay(userId: number, now = Date.now()) {
  const { paused_until } = db.prepare('SELECT paused_until FROM users WHERE id = ?').get(userId) as { paused_until: number };
  if (paused_until > now) throw new UserError(`You are on a break until ${new Date(paused_until).toUTCString()}`);
}

export function userByToken(token: string | undefined): User | null {
  if (!token) return null;
  return (db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.created_at > ?')
    .get(token, Date.now() - SESSION_DAYS * 86_400_000) as User) ?? null;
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

/** Play money: every refill adds 10,000 credits, as often as you like (the route rate-limits clicks). */
export function refill(userId: number) {
  return tx(() => ledger(userId, START_BALANCE, 'refill'));
}

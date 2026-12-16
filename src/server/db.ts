// Prototype storage: Node's built-in SQLite, one file, zero setup. See docs/DECISIONS.md #7.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  balance INTEGER NOT NULL CHECK (balance >= 0),
  client_seed TEXT NOT NULL,
  nonce INTEGER NOT NULL DEFAULT 0,
  refilled_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS mission_claims (
  user_id INTEGER NOT NULL REFERENCES users(id),
  day INTEGER NOT NULL,
  mission TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, day, mission)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS seeds (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  seed TEXT NOT NULL,
  hash TEXT NOT NULL,
  revealed_at INTEGER
);
CREATE INDEX IF NOT EXISTS seeds_user ON seeds(user_id, revealed_at);
CREATE TABLE IF NOT EXISTS bets (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  game TEXT NOT NULL,
  wager INTEGER NOT NULL,
  payout INTEGER NOT NULL,
  multiplier REAL NOT NULL,
  detail TEXT NOT NULL,
  seed_hash TEXT NOT NULL,
  client_seed TEXT NOT NULL,
  nonce INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bets_user ON bets(user_id, id);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rounds (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  game TEXT NOT NULL,
  wager INTEGER NOT NULL,
  state TEXT NOT NULL,
  seed_hash TEXT NOT NULL,
  client_seed TEXT NOT NULL,
  nonce INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, game)
);
CREATE TABLE IF NOT EXISTS crash_rounds (
  id INTEGER PRIMARY KEY,
  seed TEXT NOT NULL,
  hash TEXT NOT NULL,
  point REAL NOT NULL,
  started_at INTEGER,
  ended_at INTEGER,
  void INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS crash_bets (
  id INTEGER PRIMARY KEY,
  round_id INTEGER NOT NULL REFERENCES crash_rounds(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  wager INTEGER NOT NULL,
  auto REAL,
  cashed_at REAL,
  payout INTEGER,
  UNIQUE (round_id, user_id)
);
CREATE TABLE IF NOT EXISTS duels (
  id INTEGER PRIMARY KEY,
  creator_id INTEGER NOT NULL REFERENCES users(id),
  opponent_id INTEGER REFERENCES users(id),
  wager INTEGER NOT NULL,
  seed TEXT NOT NULL,
  hash TEXT NOT NULL,
  client_seed TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  creator_roll REAL,
  opponent_roll REAL,
  created_at INTEGER NOT NULL,
  settled_at INTEGER
);
CREATE INDEX IF NOT EXISTS duels_status ON duels(status, id);
CREATE TABLE IF NOT EXISTS chat (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  text TEXT NOT NULL,
  reply_to INTEGER REFERENCES chat(id),
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS follows (
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_id INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS chat_reports (
  message_id INTEGER NOT NULL REFERENCES chat(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (message_id, user_id)
);
CREATE INDEX IF NOT EXISTS bets_recent ON bets(created_at);
CREATE TABLE IF NOT EXISTS avatars (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  type TEXT NOT NULL,
  data BLOB NOT NULL
);`;

// Columns added after the first release; ALTER only when missing so old databases keep working.
const ADDED_COLUMNS: [string, string, string][] = [
  ['users', 'password_hash', 'TEXT'],
  ['users', 'paused_until', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'wagered', 'INTEGER NOT NULL DEFAULT 0'], // total units staked, for levels
  ['users', 'xp', 'INTEGER NOT NULL DEFAULT 0'], // mission rewards in units; level = wagered + xp
  ['users', 'raked', 'INTEGER NOT NULL DEFAULT 0'], // wagered units already paid out as rakeback
  ['users', 'chest_day', 'INTEGER NOT NULL DEFAULT 0'], // last day (UTC day number) the daily chest was opened
  ['users', 'muted_until', 'INTEGER NOT NULL DEFAULT 0'], // chat mute for begging
  ['users', 'chest_streak', 'INTEGER NOT NULL DEFAULT 0'], // days in a row the daily chest was opened
  ['users', 'level_claimed', 'INTEGER NOT NULL DEFAULT 1'], // highest level whose level-up reward was claimed
  ['users', 'weekly_day', 'INTEGER NOT NULL DEFAULT 0'], // day number of the last weekly chest
  ['chat', 'kind', "TEXT NOT NULL DEFAULT 'msg'"], // msg | win | tip | rain
  ['chat', 'meta', 'TEXT'],
  ['users', 'avatar_at', 'INTEGER NOT NULL DEFAULT 0'],
  ['duels', 'invite_id', 'INTEGER'], // a private challenge: only this player may accept // 0 = no profile picture; else its version, for cache busting
];
// Fills a newly added column from existing data, once.
const BACKFILL: Record<string, string> = {
  'users.wagered': 'UPDATE users SET wagered = (SELECT COALESCE(SUM(wager), 0) FROM bets WHERE bets.user_id = users.id)',
};

// Vercel’s app directory is read-only (mkdir data/ throws). /tmp is the writable disk, per instance.
function dbPath() {
  if (process.env.RIVAL_DB) return process.env.RIVAL_DB;
  if (process.env.VERCEL) return '/tmp/rival.db';
  return 'data/rival.db';
}
// shortcut: one sqlite file copied through a private Vercel Blob. Saves are conditional on the blob's ETag, so a request that raced another
// is redone on fresh data instead of overwriting it; fine for a class, move to Postgres for real traffic.
export const share = () => !!process.env.VERCEL && !!process.env.BLOB_READ_WRITE_TOKEN && process.env.RIVAL_DB !== ':memory:';
let dirty = false;
let etag: string | undefined; // of the blob this instance last loaded or saved

function open() {
  const path = dbPath();
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  for (const [table, col, type] of ADDED_COLUMNS) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some(c => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
      if (BACKFILL[`${table}.${col}`]) db.exec(BACKFILL[`${table}.${col}`]);
    }
  }
  return db;
}

// Reuse one connection across Next.js hot reloads.
const g = globalThis as { __rivalDb?: DatabaseSync };
function connection() { return (g.__rivalDb ??= open()); }
function reopen() { g.__rivalDb?.close(); g.__rivalDb = undefined; }

/** Writes (including RETURNING) mark the file dirty so the request can upload it. Reads do not. */
export const db = new Proxy({} as DatabaseSync, {
  get(_t, key) {
    const live = connection();
    if (key === 'prepare') return (sql: string) => {
      const stmt = live.prepare(sql);
      if (/^\s*(SELECT|PRAGMA)\b/i.test(sql)) return stmt;
      return new Proxy(stmt, { get: (s, k) => {
        const m = s[k as keyof typeof s];
        if ((k === 'run' || k === 'get' || k === 'all') && typeof m === 'function')
          return (...args: unknown[]) => { dirty = true; return (m as (...a: unknown[]) => unknown).apply(s, args); };
        return typeof m === 'function' ? (m as (...a: unknown[]) => unknown).bind(s) : m;
      } });
    };
    const v = live[key as keyof DatabaseSync];
    return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(live) : v;
  },
});

const BLOB = 'rival.db';

/** Pulls the shared database onto this instance. A missing blob just means this is the first account. */
export async function loadSharedDb() {
  if (!share()) return;
  dirty = false; // anything unsaved from an earlier request is dropped: the blob is the truth
  try {
    const { get, BlobNotFoundError } = await import('@vercel/blob');
    // ifNoneMatch: unchanged since this instance last loaded or saved it → 304 and the local file is already current.
    const res = await get(BLOB, { access: 'private', useCache: false, ...(etag ? { ifNoneMatch: etag } : {}) }).catch(e => { if (e instanceof BlobNotFoundError) return null; throw e; });
    if (!res) { etag = undefined; return; }
    if (res.statusCode !== 200 || !res.stream) return;
    etag = res.blob.etag;
    const path = dbPath();
    reopen();
    rmSync(path + '-wal', { force: true });
    rmSync(path + '-shm', { force: true });
    writeFileSync(path, Buffer.from(await new Response(res.stream).arrayBuffer()));
  } catch (e) { console.error('db load', e); }
}

/**
 * Uploads the database after a write so the next instance still has it. Only if nobody saved since we loaded:
 * returns false when another instance got there first, and the caller redoes the request on the newer copy.
 */
export async function saveSharedDb(): Promise<boolean> {
  if (!share() || !dirty) return true;
  const { put, BlobPreconditionFailedError } = await import('@vercel/blob');
  try {
    connection().exec('PRAGMA wal_checkpoint(TRUNCATE)');
    const r = await put(BLOB, readFileSync(/*turbopackIgnore: true*/ dbPath()), {
      access: 'private', addRandomSuffix: false, allowOverwrite: true, ...(etag ? { ifMatch: etag } : {}),
      contentType: 'application/octet-stream', cacheControlMaxAge: 60,
    });
    etag = r.etag;
    dirty = false;
    return true;
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) { dirty = false; return false; }
    console.error('db save', e);
    return true;
  }
}

/** Runs fn in one write transaction; any throw rolls everything back. */
export function tx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export class UserError extends Error {}

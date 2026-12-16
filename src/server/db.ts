// Prototype storage: Node's built-in SQLite, one file, zero setup. See docs/DECISIONS.md #7.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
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
  ['chat', 'kind', "TEXT NOT NULL DEFAULT 'msg'"], // msg | win | tip | rain
  ['chat', 'meta', 'TEXT'],
  ['users', 'avatar_at', 'INTEGER NOT NULL DEFAULT 0'], // 0 = no profile picture; else its version, for cache busting
];
// Fills a newly added column from existing data, once.
const BACKFILL: Record<string, string> = {
  'users.wagered': 'UPDATE users SET wagered = (SELECT COALESCE(SUM(wager), 0) FROM bets WHERE bets.user_id = users.id)',
};

function open() {
  const path = process.env.RIVAL_DB ?? 'data/rival.db';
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
export const db = (g.__rivalDb ??= open());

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

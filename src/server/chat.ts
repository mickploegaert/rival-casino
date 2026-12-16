// Public chat with moderation: signed-in only, word filter, slow mode, reports hide a message.
import { db, tx, UserError } from './db.ts';

export const SLOW_MODE_MS = 3000;
export const MAX_LEN = 200;
export const REPORTS_TO_HIDE = 3;
export const ANNOUNCEMENT = 'Welcome to RIVAL. Virtual credits only, be kind, no links. 18+.';

// shortcut: a short fixed list; move to a managed list (and add Dutch/other languages) before opening chat widely.
const BLOCKED = ['fuck', 'shit', 'cunt', 'bitch', 'nigger', 'faggot', 'retard', 'kanker', 'kut', 'tering', 'hoer'];
const WORDS = new RegExp(`\\b(${BLOCKED.join('|')})\\w*`, 'gi');
const LINKS = /\b(https?:\/\/|www\.)\S+|\b\S+\.(com|net|org|io|gg|nl|xyz)\b/gi;

export const clean = (t: string) => t.replace(WORDS, m => '*'.repeat(m.length)).replace(LINKS, '[link removed]');

type Msg = { id: number; name: string; text: string; reply_to: number | null; reply_name: string | null; reply_text: string | null; created_at: number };

export function messages(after = 0): Msg[] {
  return (db.prepare(`SELECT c.id, u.name, c.text, c.reply_to, ru.name AS reply_name, r.text AS reply_text, c.created_at
    FROM chat c JOIN users u ON u.id = c.user_id
    LEFT JOIN chat r ON r.id = c.reply_to AND r.hidden = 0 LEFT JOIN users ru ON ru.id = r.user_id
    WHERE c.hidden = 0 AND c.id > ? ORDER BY c.id DESC LIMIT 50`).all(after) as Msg[]).reverse();
}

export function hiddenSince(ids: number[]) {
  if (!ids.length) return [];
  return (db.prepare(`SELECT id FROM chat WHERE hidden = 1 AND id IN (${ids.map(() => '?').join(',')})`).all(...ids) as { id: number }[]).map(r => r.id);
}

export function post(userId: number, raw: unknown, replyTo: unknown, now = Date.now()) {
  const text = clean(String(raw ?? '').replace(/\s+/g, ' ').trim());
  if (!text) throw new UserError('Type a message first');
  if (text.length > MAX_LEN) throw new UserError(`Keep it under ${MAX_LEN} characters`);
  const reply = Number.isInteger(replyTo) ? (replyTo as number) : null;
  return tx(() => {
    const last = db.prepare('SELECT MAX(created_at) AS t FROM chat WHERE user_id = ?').get(userId) as { t: number | null };
    if (last.t && now - last.t < SLOW_MODE_MS) throw new UserError(`Slow mode: one message every ${SLOW_MODE_MS / 1000} seconds`);
    if (reply && !db.prepare('SELECT 1 FROM chat WHERE id = ? AND hidden = 0').get(reply)) throw new UserError('That message is gone');
    const r = db.prepare('INSERT INTO chat (user_id, text, reply_to, created_at) VALUES (?, ?, ?, ?)').run(userId, text, reply, now);
    return { id: Number(r.lastInsertRowid) };
  });
}

/** Each player can report a message once; enough reports hide it for everybody. */
export function report(userId: number, messageId: unknown) {
  if (!Number.isInteger(messageId)) throw new UserError('Unknown message');
  return tx(() => {
    const m = db.prepare('SELECT user_id FROM chat WHERE id = ?').get(messageId as number) as { user_id: number } | undefined;
    if (!m) throw new UserError('Unknown message');
    if (m.user_id === userId) throw new UserError('You cannot report your own message');
    db.prepare('INSERT OR IGNORE INTO chat_reports (message_id, user_id) VALUES (?, ?)').run(messageId as number, userId);
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM chat_reports WHERE message_id = ?').get(messageId as number) as { n: number };
    if (n >= REPORTS_TO_HIDE) db.prepare('UPDATE chat SET hidden = 1 WHERE id = ?').run(messageId as number);
    return { hidden: n >= REPORTS_TO_HIDE };
  });
}

// Online count: browsers that polled chat in the last 30 seconds. shortcut: per process, in memory.
const seen = new Map<string, number>();
export function online(clientId: string | null, now = Date.now()) {
  if (clientId && /^[a-z0-9]{8,32}$/.test(clientId)) seen.set(clientId, now);
  for (const [k, t] of seen) if (now - t > 30_000) seen.delete(k);
  return seen.size;
}

/** Players who placed a bet in each game in the last 10 minutes: real numbers, no padding. */
export function playing(now = Date.now()) {
  const rows = db.prepare('SELECT game, COUNT(DISTINCT user_id) AS n FROM bets WHERE created_at > ? GROUP BY game').all(now - 600_000) as { game: string; n: number }[];
  const crash = db.prepare('SELECT COUNT(DISTINCT b.user_id) AS n FROM crash_bets b JOIN crash_rounds r ON r.id = b.round_id WHERE r.started_at > ? OR r.started_at IS NULL').get(now - 600_000) as { n: number };
  const out: Record<string, number> = Object.fromEntries(rows.map(r => [r.game, r.n]));
  out.crash = Math.max(out.crash ?? 0, crash.n);
  return out;
}

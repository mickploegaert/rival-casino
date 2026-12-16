// Public chat: signed-in only, slow mode, links removed, a mute for begging, reports hide a message.
import { db, tx, UserError } from './db.ts';
import { ledger } from './account.ts';
import { levelOf } from '../lib/levels.ts';

export const SLOW_MODE_MS = 3000;
export const MAX_LEN = 200;
export const REPORTS_TO_HIDE = 3;
export const ANNOUNCEMENT = 'Welcome to RIVAL. Virtual credits only, 18+. No links. Begging for tips or rain = 30 minute mute.';

// No word filter, as on Duel: people say what they want. Begging for tips or rain is the one thing that gets a mute.
export const BEG_MUTE_MS = 30 * 60_000;
// shortcut: an English/Dutch phrase list; a determined beggar can reword, then reports still hide the message.
const BEGGING = /\b(tip|tips|tipp?\s*me|rain|spare|send|give|gimme|drop|borrow|lend|loan|geef|stuur)\b[^.?!]{0,30}\b(me|pls|plz|please|alsjeblieft|aub|some|credits?|money|coins?|bucks?|\$)\b|\b(can|could|pls|plz|please|kan|mag)\b[^.?!]{0,20}\b(get|have|krijgen|hebben)\b[^.?!]{0,20}\b(tip|credits?|money|coins?|geld|some)\b|\b(i'?m|im|ben)\s+(broke|blut)\b[^.?!]{0,30}\b(help|tip|pls|plz|please)\b|\bbeg(ging)?\b/i;
export const isBegging = (t: string) => BEGGING.test(t);
// Links stay blocked (phishing, other casinos); words are free.
const LINKS = /\b(https?:\/\/|www\.)\S+|\b\S+\.(com|net|org|io|gg|nl|xyz|be|co|me|bet|casino)\b(\/\S*)?/gi;
export const clean = (t: string) => t.replace(LINKS, '[link removed]');

type Row = { id: number; uid: number; avatar_at: number; name: string; text: string; kind: string; meta: string | null; wagered: number; reply_to: number | null; reply_name: string | null; reply_text: string | null; created_at: number };
export type Msg = Omit<Row, 'meta' | 'wagered' | 'uid' | 'avatar_at'> & { meta: Record<string, unknown> | null; level: number; color: string; avatar: string | null };

export function messages(after = 0): Msg[] {
  const rows = db.prepare(`SELECT c.id, u.id AS uid, u.avatar_at, u.name, c.text, c.kind, c.meta, u.wagered + u.xp AS wagered, c.reply_to, ru.name AS reply_name, r.text AS reply_text, c.created_at
    FROM chat c JOIN users u ON u.id = c.user_id
    LEFT JOIN chat r ON r.id = c.reply_to AND r.hidden = 0 LEFT JOIN users ru ON ru.id = r.user_id
    WHERE c.hidden = 0 AND c.id > ? AND (c.kind != 'win' OR json_extract(c.meta, '$.payout') >= ${BIG_WIN}) ORDER BY c.id DESC LIMIT 50`).all(after) as Row[];
  return rows.reverse().map(({ meta, wagered, uid, avatar_at, ...m }) => { const l = levelOf(wagered); return { ...m,  meta: meta ? JSON.parse(meta) : null, level: l.level, color: l.color, avatar: avatar_at ? `/api/avatar/${uid}?v=${avatar_at}` : null }; });
}

// Big wins go into the chat feed as ticker lines.
export const BIG_WIN = 250_000; // wins paying $2,500 or more
export function announceWin(userId: number, game: string, wager: number, payout: number, multiplier: number) {
  if (payout < BIG_WIN || payout <= wager) return;
  db.prepare("INSERT INTO chat (user_id, text, kind, meta, created_at) VALUES (?, '', 'win', ?, ?)")
    .run(userId, JSON.stringify({ game, wager, payout, multiplier }), Date.now());
}

const userByName = (name: string) => db.prepare('SELECT id, name FROM users WHERE name = ?').get(name) as { id: number; name: string } | undefined;
const credits = (v: unknown, min: number, max: number) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new UserError(`Amount must be ${min.toLocaleString('en')}–${max.toLocaleString('en')} credits`);
  return Math.round(v * 100);
};

/** Sends play money to another player and says so in chat. */
export function tip(userId: number, toName: unknown, amount: unknown, now = Date.now()) {
  const units = credits(amount, 1, 1_000_000);
  return tx(() => {
    const to = userByName(String(toName ?? '').replace(/^@/, '').trim());
    if (!to) throw new UserError('No player with that name');
    if (to.id === userId) throw new UserError('You cannot tip yourself');
    ledger(userId, -units, `tip to ${to.name}`);
    ledger(to.id, units, 'tip received');
    db.prepare("INSERT INTO chat (user_id, text, kind, meta, created_at) VALUES (?, '', 'tip', ?, ?)").run(userId, JSON.stringify({ to: to.name, amount: units }), now);
    return { balance: (db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance };
  });
}

export const RAIN = { windowMs: 15 * 60_000, maxPeople: 25 };

/** Splits play money equally between players who chatted in the last 15 minutes (not the sender). */
export function rain(userId: number, amount: unknown, now = Date.now()) {
  const units = credits(amount, 10, 1_000_000);
  return tx(() => {
    const people = db.prepare(`SELECT DISTINCT user_id FROM chat WHERE kind = 'msg' AND hidden = 0 AND created_at > ? AND user_id != ?
      ORDER BY created_at DESC LIMIT ?`).all(now - RAIN.windowMs, userId, RAIN.maxPeople) as { user_id: number }[];
    if (!people.length) throw new UserError('Nobody else has chatted in the last 15 minutes');
    const each = Math.floor(units / people.length);
    if (each < 1) throw new UserError('Too little to split');
    ledger(userId, -each * people.length, 'rain');
    for (const p of people) ledger(p.user_id, each, 'rain received');
    db.prepare("INSERT INTO chat (user_id, text, kind, meta, created_at) VALUES (?, '', 'rain', ?, ?)").run(userId, JSON.stringify({ amount: each * people.length, each, people: people.length }), now);
    return { balance: (db.prepare('SELECT balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance, each, people: people.length };
  });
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
    const muted = (db.prepare('SELECT muted_until FROM users WHERE id = ?').get(userId) as { muted_until: number }).muted_until;
    if (muted > now) throw new UserError(`Muted for begging: ${Math.ceil((muted - now) / 60_000)} more minutes`);
    if (isBegging(text)) {
      db.prepare('UPDATE users SET muted_until = ? WHERE id = ?').run(now + BEG_MUTE_MS, userId);
      return { muted: BEG_MUTE_MS, id: 0 };
    }
    const last = db.prepare("SELECT MAX(created_at) AS t FROM chat WHERE user_id = ? AND kind = 'msg'").get(userId) as { t: number | null };
    if (last.t && now - last.t < SLOW_MODE_MS) throw new UserError(`Slow mode: one message every ${SLOW_MODE_MS / 1000} seconds`);
    if (reply && !db.prepare("SELECT 1 FROM chat WHERE id = ? AND hidden = 0 AND kind = 'msg'").get(reply)) throw new UserError('That message is gone');
    const r = db.prepare('INSERT INTO chat (user_id, text, reply_to, created_at) VALUES (?, ?, ?, ?)').run(userId, text, reply, now);
    return { id: Number(r.lastInsertRowid) };
  });
}

/** Each player can report a message once; enough reports hide it for everybody. */
export function report(userId: number, messageId: unknown) {
  if (!Number.isInteger(messageId)) throw new UserError('Unknown message');
  return tx(() => {
    const m = db.prepare("SELECT user_id FROM chat WHERE id = ? AND kind = 'msg'").get(messageId as number) as { user_id: number } | undefined;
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

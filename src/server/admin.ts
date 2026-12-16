// Moderation for the site owner: hide chat messages (reversible) and mute players.
// Admins are named in the RIVAL_ADMINS environment variable, comma separated (case-insensitive).
import { db, UserError } from './db.ts';
import type { User } from './account.ts';

export const isAdmin = (u: User | null) =>
  !!u && (process.env.RIVAL_ADMINS ?? '').split(',').map(n => n.trim().toLowerCase()).filter(Boolean).includes(u.name.toLowerCase());
export function assertAdmin(u: User | null) { if (!isAdmin(u)) throw new UserError('Admins only'); }

/** Latest player messages, hidden ones included; `q` filters on text or name. */
export function chatLog(q = '') {
  const like = `%${q.slice(0, 60)}%`;
  return db.prepare(`SELECT c.id, c.text, c.hidden, c.created_at, u.name, u.muted_until FROM chat c JOIN users u ON u.id = c.user_id
    WHERE c.kind = 'msg' AND (? = '' OR c.text LIKE ? OR u.name LIKE ?) ORDER BY c.id DESC LIMIT 200`).all(q, like, like);
}
export function setHidden(ids: unknown, hidden: boolean) {
  const list = (Array.isArray(ids) ? ids : []).filter(Number.isInteger).slice(0, 500) as number[];
  if (!list.length) throw new UserError('Pick messages first');
  db.prepare(`UPDATE chat SET hidden = ? WHERE kind = 'msg' AND id IN (${list.map(() => '?').join(',')})`).run(hidden ? 1 : 0, ...list);
  return { n: list.length };
}
/** minutes = 0 lifts the mute. */
export function mute(name: unknown, minutes: unknown, now = Date.now()) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m < 0 || m > 60 * 24 * 365) throw new UserError('Mute between 0 minutes and a year');
  const r = db.prepare('UPDATE users SET muted_until = ? WHERE name = ?').run(m ? now + m * 60_000 : 0, String(name ?? '').slice(0, 32));
  if (!r.changes) throw new UserError('No player with that name');
  return { mutedUntil: m ? now + m * 60_000 : 0 };
}

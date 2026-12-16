// Friends: follow players, see what they are playing, and the private duels waiting for you.
import { db, UserError } from './db.ts';

const target = (name: unknown) => {
  const t = db.prepare('SELECT id FROM users WHERE name = ?').get(String(name ?? '').slice(0, 32)) as { id: number } | undefined;
  if (!t) throw new UserError('No player with that name');
  return t.id;
};
export function follow(userId: number, name: unknown) {
  const id = target(name);
  if (id === userId) throw new UserError('You cannot follow yourself');
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM follows WHERE user_id = ?').get(userId) as { n: number };
  if (n >= 100) throw new UserError('You follow 100 players already');
  db.prepare('INSERT OR IGNORE INTO follows (user_id, target_id, created_at) VALUES (?, ?, ?)').run(userId, id, Date.now());
  return { following: true };
}
export function unfollow(userId: number, name: unknown) {
  db.prepare('DELETE FROM follows WHERE user_id = ? AND target_id = ?').run(userId, target(name));
  return { following: false };
}

/** The players you follow, most recently active first, with their last game. "Online" = a bet in the last 5 minutes. */
export function friends(userId: number, now = Date.now()) {
  const rows = db.prepare(`SELECT u.id, u.name, u.avatar_at, u.wagered + u.xp AS lvl,
      (SELECT b.game FROM bets b WHERE b.user_id = u.id ORDER BY b.id DESC LIMIT 1) AS game,
      (SELECT MAX(b.created_at) FROM bets b WHERE b.user_id = u.id) AS last
    FROM follows f JOIN users u ON u.id = f.target_id WHERE f.user_id = ? ORDER BY last DESC NULLS LAST, u.name`).all(userId) as
    { id: number; name: string; avatar_at: number; lvl: number; game: string | null; last: number | null }[];
  const invites = db.prepare("SELECT d.id, d.wager, u.name FROM duels d JOIN users u ON u.id = d.creator_id WHERE d.status = 'open' AND d.invite_id = ? ORDER BY d.id DESC").all(userId) as { id: number; wager: number; name: string }[];
  return {
    friends: rows.map(r => ({ name: r.name, avatar: r.avatar_at ? `/api/avatar/${r.id}?v=${r.avatar_at}` : null, lvl: r.lvl, game: r.game, last: r.last, online: !!r.last && now - r.last < 5 * 60_000 })),
    invites,
  };
}

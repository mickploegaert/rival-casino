import { playerStats, recentGames, publicProfile } from '@/server/play.ts';
import { route, body, rateLimit } from '@/server/http.ts';
import { setAvatar } from '@/server/account.ts';
import { UserError } from '@/server/db.ts';

export const POST = route(async (req, u) => { rateLimit(u!.id, 3, 10_000); return { avatarAt: setAvatar(u!.id, (await body(req)).avatar) }; });

export const GET = route((req, u) => {
  const q = new URL(req.url).searchParams;
  if (q.has('name')) return publicProfile(q.get('name'), u?.id);
  if (!u) throw new UserError('Sign in first');
  return q.has('recent') ? { recent: recentGames(u.id) } : playerStats(u.id);
}, false);

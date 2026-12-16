import { playerStats, recentGames } from '@/server/play.ts';
import { route, body, rateLimit } from '@/server/http.ts';
import { setAvatar } from '@/server/account.ts';

export const POST = route(async (req, u) => { rateLimit(u!.id, 3, 10_000); return { avatarAt: setAvatar(u!.id, (await body(req)).avatar) }; });

export const GET = route((req, u) => (new URL(req.url).searchParams.has('recent') ? { recent: recentGames(u!.id) } : playerStats(u!.id)));

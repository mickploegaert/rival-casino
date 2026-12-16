import { playerStats, recentGames } from '@/server/play.ts';
import { route } from '@/server/http.ts';

export const GET = route((req, u) => (new URL(req.url).searchParams.has('recent') ? { recent: recentGames(u!.id) } : playerStats(u!.id)));

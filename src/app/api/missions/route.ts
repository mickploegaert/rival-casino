import { missions, claim, topToday } from '@/server/missions.ts';
import { route, body } from '@/server/http.ts';

export const GET = route((req, u) => {
  const game = new URL(req.url).searchParams.get('top');
  if (game) return { bets: topToday(game) };
  return u ? missions(u.id) : { list: [], resetsIn: 0 };
}, false);

export const POST = route(async (req, u) => claim(u!.id, String((await body(req)).id ?? '')));

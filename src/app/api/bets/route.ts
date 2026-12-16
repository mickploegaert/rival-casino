import { recentBets, leaders } from '@/server/play.ts';
import { route } from '@/server/http.ts';

export const GET = route((req, u) =>
  new URL(req.url).searchParams.has('mine') ? { bets: u ? recentBets(u.id) : [] } : { bets: recentBets(), leaders: leaders() }, false);

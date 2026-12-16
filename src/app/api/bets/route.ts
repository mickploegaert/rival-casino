import { recentBets, leaders, bullFeed } from '@/server/play.ts';
import { route } from '@/server/http.ts';

export const GET = route((req, u) => {
  const q = new URL(req.url).searchParams;
  if (q.has('bull')) return bullFeed();
  if (q.has('mine')) return { bets: u ? recentBets(u.id) : [] };
  return { bets: recentBets(undefined, q.has('big') ? 'big' : q.has('high') ? 'high' : q.has('wins') ? 'wins' : 'all'), leaders: leaders() };
}, false);

import { play, openRound, GAMES, type Game } from '@/server/play.ts';
import { route, body, rateLimit } from '@/server/http.ts';

export const POST = route(async (req, u) => {
  rateLimit(u!.id);
  return play(u!.id, await body(req));
});

export const GET = route((req, u) => {
  const game = new URL(req.url).searchParams.get('game') as Game;
  return { round: u && GAMES.includes(game) ? openRound(u.id, game) : null };
}, false);

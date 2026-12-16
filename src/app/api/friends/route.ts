import { follow, unfollow, friends } from '@/server/friends.ts';
import { route, body, rateLimit } from '@/server/http.ts';
import { UserError } from '@/server/db.ts';

export const GET = route((_req, u) => friends(u!.id));

export const POST = route(async (req, u) => {
  rateLimit(u!.id, 10, 10_000);
  const b = await body(req);
  if (b.action === 'follow') return follow(u!.id, b.name);
  if (b.action === 'unfollow') return unfollow(u!.id, b.name);
  throw new UserError('Unknown action');
});

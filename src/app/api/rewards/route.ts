import { rewards, claimRakeback, openChest } from '@/server/rewards.ts';
import { route, body, rateLimit } from '@/server/http.ts';

export const GET = route((_req, u) => rewards(u!.id));

export const POST = route(async (req, u) => {
  rateLimit(u!.id, 2, 1000);
  return (await body(req)).what === 'chest' ? openChest(u!.id) : claimRakeback(u!.id);
});

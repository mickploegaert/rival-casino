import { rewards, claimRakeback, openChest, openWeekly, claimLevel } from '@/server/rewards.ts';
import { route, body, rateLimit } from '@/server/http.ts';

export const GET = route((_req, u) => rewards(u!.id));

export const POST = route(async (req, u) => {
  rateLimit(u!.id, 2, 1000);
  const what = (await body(req)).what;
  return what === 'chest' ? openChest(u!.id) : what === 'weekly' ? openWeekly(u!.id) : what === 'level' ? claimLevel(u!.id) : claimRakeback(u!.id);
});

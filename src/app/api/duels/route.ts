import { createDuel, acceptDuel, cancelDuel, listDuels } from '@/server/duels.ts';
import { route, body, rateLimit } from '@/server/http.ts';
import { UserError } from '@/server/db.ts';

export const GET = route((_req, u) => listDuels(u?.id), false);

export const POST = route(async (req, u) => {
  rateLimit(u!.id, 5);
  const b = await body(req);
  if (b.action === 'create') return createDuel(u!.id, b);
  if (b.action === 'accept') return acceptDuel(u!.id, b.id);
  if (b.action === 'cancel') return cancelDuel(u!.id, b.id);
  throw new UserError('Unknown action');
});

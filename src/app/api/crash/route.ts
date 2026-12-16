import { placeBet, cashOut, snapshot, startLoop } from '@/server/crash.ts';
import { route, body, rateLimit } from '@/server/http.ts';


export const GET = route(() => { startLoop(); return snapshot(); }, false);

export const POST = route(async (req, u) => {
  startLoop();
  rateLimit(u!.id);
  const b = await body(req);
  return b.action === 'cashout' ? cashOut(u!.id) : placeBet(u!.id, u!.name, b);
});

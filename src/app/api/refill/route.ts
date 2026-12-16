import { refill } from '@/server/account.ts';
import { route, rateLimit } from '@/server/http.ts';

export const POST = route((_req, u) => { rateLimit(u!.id, 2, 1000); return { balance: refill(u!.id) }; });

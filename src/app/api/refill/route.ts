import { refill } from '@/server/account.ts';
import { route } from '@/server/http.ts';

export const POST = route((_req, u) => ({ balance: refill(u!.id) }));

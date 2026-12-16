import { activeSeedHash } from '@/server/account.ts';
import { route } from '@/server/http.ts';

export const GET = route((_req, u) => ({
  user: u && { name: u.name, balance: u.balance, clientSeed: u.client_seed, nonce: u.nonce, seedHash: activeSeedHash(u.id) },
}), false);

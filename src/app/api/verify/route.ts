import * as fair from '@/games/fair.ts';
import { UserError } from '@/server/db.ts';
import { route, body } from '@/server/http.ts';

// Pure recomputation from seeds the player supplies; touches no stored data.
export const POST = route(async req => {
  const b = await body(req);
  const { serverSeed, clientSeed, game } = b;
  const nonce = Number(b.nonce);
  if (typeof serverSeed !== 'string' || typeof clientSeed !== 'string' || serverSeed.length > 128 || clientSeed.length > 64 || !Number.isInteger(nonce) || nonce < 0)
    throw new UserError('Enter a server seed, client seed and nonce');
  const s = { serverSeed, clientSeed, nonce };
  const hash = fair.hashSeed(serverSeed);
  switch (game) {
    case 'dice': return { hash, roll: Math.floor(fair.floats(s, 1)[0] * 10001) / 100 };
    case 'limbo': case 'crash': return { hash, result: fair.crash(s) };
    case 'plinko': return { hash, ...fair.plinko(s) };
    case 'duel': return { hash, ...fair.duel(s) };
    case 'mines': return { hash, mines: fair.mines(s, Math.min(24, Math.max(1, Number(b.mines) || 3))) };
    case 'towers': return { hash, bombs: fair.towers(s) };
    default: throw new UserError('Unknown game');
  }
}, false);

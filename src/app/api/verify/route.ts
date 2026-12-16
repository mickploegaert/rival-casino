import * as fair from '@/games/fair.ts';
import { PLINKO_ROWS, PLINKO_RISKS, type Risk } from '@/games/plinko-table.ts';
import { roundPoint } from '@/server/crash.ts';
import { spin, SLOT_IDS, type SlotId } from '@/games/slots.ts';
import { UserError } from '@/server/db.ts';
import { route, body } from '@/server/http.ts';

// Pure recomputation from seeds the player supplies; touches no stored data.
export const POST = route(async req => {
  const b = await body(req);
  const { serverSeed, clientSeed, game } = b;
  const nonce = Number(b.nonce);
  if (typeof serverSeed !== 'string' || serverSeed.length > 128 || !Number.isInteger(nonce) || nonce < 0) throw new UserError('Enter a server seed and nonce');
  const hash = fair.hashSeed(serverSeed);
  if (game === 'crash') return { hash, round: nonce, point: roundPoint(serverSeed, nonce) };
  if (typeof clientSeed !== 'string' || clientSeed.length > 64) throw new UserError('Enter the client seed');
  const s = { serverSeed, clientSeed, nonce };
  if (SLOT_IDS.includes(game as SlotId)) {
    const it = fair.floatStream(s);
    const r = spin(game as SlotId, () => it.next().value);
    return { hash, multiplier: r.multiplier, ...(r.kind === 'lines' ? { board: r.base.grid, freeSpins: r.free.length } : { tumbles: r.steps.length - 1, orbs: r.orbs, finalBoard: r.steps.at(-1)!.grid.map(c => c.map(x => x.v ? `orb ${x.v}x` : x.s)) }) };
  }
  switch (game) {
    case 'dice': return { hash, roll: Math.floor(fair.floats(s, 1)[0] * 10001) / 100 };
    case 'limbo': return { hash, result: fair.crash(s) };
    case 'plinko': {
      const rows = PLINKO_ROWS.includes(Number(b.rows) as 8) ? Number(b.rows) : 8;
      const risk = PLINKO_RISKS.includes(b.risk as Risk) ? (b.risk as Risk) : 'medium';
      return { hash, rows, risk, ...fair.plinko(s, rows, risk) };
    }
    case 'duel': return { hash, ...fair.duel(s) };
    case 'mines': return { hash, mines: fair.mines(s, Math.min(24, Math.max(1, Number(b.mines) || 3))) };
    case 'towers': return { hash, traps: fair.towers(s, [2, 3, 4].includes(Number(b.doors)) ? Number(b.doors) : 4) };
    default: throw new UserError('Unknown game');
  }
}, false);

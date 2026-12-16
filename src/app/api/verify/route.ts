import * as fair from '@/games/fair.ts';
import { PLINKO_ROWS, PLINKO_RISKS, type Risk } from '@/games/plinko-table.ts';
import { roundPoint } from '@/server/crash.ts';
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
  if (game === 'blackjack') {
    const names = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], suits = ['♠', '♥', '♦', '♣'];
    const deck = fair.blackjackDeck(s).slice(0, 16).map(c => names[c % 13] + suits[Math.floor(c / 13)]);
    return { hash, cardsInDealOrder: deck, note: 'You, dealer, you, dealer (hole card), then every hit, double, split and dealer card in turn.' };
  }
  switch (game) {
    case 'dice': return { hash, roll: Math.floor(fair.floats(s, 1)[0] * 10001) / 100 };
    case 'limbo': return { hash, result: fair.crash(s) };
    case 'plinko': {
      const rows = PLINKO_ROWS.includes(Number(b.rows) as (typeof PLINKO_ROWS)[number]) ? Number(b.rows) : 8;
      const risk = PLINKO_RISKS.includes(b.risk as Risk) ? (b.risk as Risk) : 'medium';
      return { hash, rows, risk, ...fair.plinko(s, rows, risk) };
    }
    case 'duel': return { hash, ...fair.duel(s) };
    case 'mines': return { hash, mines: fair.mines(s, Math.min(24, Math.max(1, Number(b.mines) || 3))) };
    case 'towers': { const d = fair.TOWER_DIFFS[b.difficulty as fair.TowerDiff] ?? fair.TOWER_DIFFS.easy; return { hash, traps: fair.towers(s, d[0], d[1]) }; }
    case 'bullrun': return { hash, path: fair.bullPath(s).map(p => Math.round(p * 100) / 100) };
    default: throw new UserError('Unknown game');
  }
}, false);

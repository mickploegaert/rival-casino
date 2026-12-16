import { db, UserError } from './db.ts';

/** Daily missions: three a day for everyone, checked against the bets table, XP on claim (counts toward the level). */
type Mission = { id: string; text: string; game?: string; kind: 'bets' | 'mult' | 'wins'; need: number; mult?: number; xp: number };
const POOL: Mission[] = [
  { id: 'mines-10x', text: 'Hit 10× or more in Mines', game: 'mines', kind: 'mult', mult: 10, need: 1, xp: 600 },
  { id: 'bj-5', text: 'Play 5 hands of Blackjack', game: 'blackjack', kind: 'bets', need: 5, xp: 300 },
  { id: 'crash-2x', text: 'Cash out at 2× or more in Crash, 3 times', game: 'crash', kind: 'mult', mult: 2, need: 3, xp: 500 },
  { id: 'plinko-20', text: 'Drop 20 Plinko balls', game: 'plinko', kind: 'bets', need: 20, xp: 300 },
  { id: 'dice-wins', text: 'Win 5 Dice rolls', game: 'dice', kind: 'wins', need: 5, xp: 300 },
  { id: 'limbo-5x', text: 'Land a 5× in Limbo', game: 'limbo', kind: 'mult', mult: 5, need: 1, xp: 400 },
  { id: 'towers-3x', text: 'Climb Towers to 3× or more', game: 'towers', kind: 'mult', mult: 3, need: 1, xp: 450 },
  { id: 'bull-2x', text: 'Sell a Bull Run position at 2× or more', game: 'bullrun', kind: 'mult', mult: 2, need: 1, xp: 500 },
  { id: 'duel-3', text: 'Win 3 duels', game: 'duel', kind: 'wins', need: 3, xp: 350 },
  { id: 'any-25', text: 'Place 25 bets on any Original', kind: 'bets', need: 25, xp: 400 },
];
const DAY = 86_400_000;

export function today(now = Date.now()) {
  const day = Math.floor(now / DAY);
  return { day, list: [0, 1, 2].map(k => POOL[(day * 3 + k * 4) % POOL.length]) }; // steps of 4 over 10: three different ones
}

export function missions(userId: number, now = Date.now()) {
  const { day, list } = today(now);
  const claimed = new Set((db.prepare('SELECT mission FROM mission_claims WHERE user_id = ? AND day = ?').all(userId, day) as { mission: string }[]).map(r => r.mission));
  return {
    resetsIn: (day + 1) * DAY - now,
    list: list.map(m => {
      const where = ['user_id = ?', 'created_at >= ?'], args: (string | number)[] = [userId, day * DAY];
      if (m.game) { where.push('game = ?'); args.push(m.game); }
      if (m.kind === 'mult') { where.push('multiplier >= ? AND payout > 0'); args.push(m.mult!); }
      if (m.kind === 'wins') where.push('payout > wager');
      const n = (db.prepare(`SELECT COUNT(*) AS n FROM bets WHERE ${where.join(' AND ')}`).get(...args) as { n: number }).n;
      return { id: m.id, text: m.text, game: m.game ?? null, xp: m.xp, need: m.need, have: Math.min(n, m.need), claimed: claimed.has(m.id) };
    }),
  };
}

export function claim(userId: number, id: string, now = Date.now()) {
  const m = missions(userId, now).list.find(x => x.id === id);
  if (!m) throw new UserError('That mission is not on today\'s list');
  if (m.claimed) throw new UserError('Already claimed');
  if (m.have < m.need) throw new UserError('Not finished yet');
  db.prepare('INSERT INTO mission_claims (user_id, day, mission, created_at) VALUES (?, ?, ?, ?)').run(userId, today(now).day, id, now);
  db.prepare('UPDATE users SET xp = xp + ? WHERE id = ?').run(m.xp * 100, userId); // stored in units, like wagered
  return missions(userId, now);
}

/** Best payouts of the day in one game. */
export function topToday(game: string, now = Date.now()) {
  return db.prepare('SELECT b.id, b.game, b.wager, b.payout, b.multiplier, b.created_at, u.name FROM bets b JOIN users u ON u.id = b.user_id WHERE b.game = ? AND b.created_at >= ? AND b.payout > b.wager ORDER BY b.payout DESC LIMIT 10')
    .all(game, Math.floor(now / DAY) * DAY);
}

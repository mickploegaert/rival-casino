import { randomInt } from 'node:crypto';
import { db, tx, UserError } from './db.ts';
import { ledger } from './account.ts';

/** Rakeback: a share of everything wagered since the last claim. */
export const RAKEBACK = 0.005; // 0.5% of wagered, half the house edge
const DAY = 86_400_000;

/** Daily chest: one spin a day, the server draws the prize. Amounts in credits, weights sum to 1000. */
export const CHEST: { credits: number; weight: number }[] = [
  { credits: 100, weight: 380 }, { credits: 250, weight: 260 }, { credits: 500, weight: 170 }, { credits: 1_000, weight: 100 },
  { credits: 2_500, weight: 55 }, { credits: 5_000, weight: 25 }, { credits: 10_000, weight: 9 }, { credits: 50_000, weight: 1 },
];

type Row = { wagered: number; raked: number; chest_day: number };
const row = (userId: number) => db.prepare('SELECT wagered, raked, chest_day FROM users WHERE id = ?').get(userId) as Row;

export function rewards(userId: number, now = Date.now()) {
  const r = row(userId), day = Math.floor(now / DAY);
  return { rakeback: Math.floor((r.wagered - r.raked) * RAKEBACK), chestReady: r.chest_day < day, chestIn: (day + 1) * DAY - now, chest: CHEST.map(c => c.credits) };
}

export function claimRakeback(userId: number) {
  return tx(() => {
    const r = row(userId), amount = Math.floor((r.wagered - r.raked) * RAKEBACK);
    if (amount < 1) throw new UserError('Nothing to claim yet, play a few rounds first');
    db.prepare('UPDATE users SET raked = ? WHERE id = ?').run(r.wagered, userId);
    return { amount, balance: ledger(userId, amount, 'rakeback') };
  });
}

export function openChest(userId: number, now = Date.now(), roll = randomInt(1000)) {
  return tx(() => {
    const day = Math.floor(now / DAY);
    if (row(userId).chest_day >= day) throw new UserError('Come back tomorrow for the next chest');
    let i = 0;
    for (let left = roll; left >= CHEST[i].weight; i++) left -= CHEST[i].weight;
    db.prepare('UPDATE users SET chest_day = ? WHERE id = ?').run(day, userId);
    const amount = CHEST[i].credits * 100;
    return { index: i, amount, balance: ledger(userId, amount, 'daily chest') };
  });
}

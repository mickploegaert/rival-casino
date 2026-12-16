import { randomInt } from 'node:crypto';
import { db, tx, UserError } from './db.ts';
import { ledger } from './account.ts';
import { levelOf } from '../lib/levels.ts';

/** Rakeback: a share of everything wagered since the last claim. */
export const RAKEBACK = 0.005; // 0.5% of wagered, half the house edge
const DAY = 86_400_000;

/** Daily chest: one spin a day, the server draws the prize. Amounts in credits, weights sum to 1000. */
export const CHEST: { credits: number; weight: number }[] = [
  { credits: 100, weight: 380 }, { credits: 250, weight: 260 }, { credits: 500, weight: 170 }, { credits: 1_000, weight: 100 },
  { credits: 2_500, weight: 55 }, { credits: 5_000, weight: 25 }, { credits: 10_000, weight: 9 }, { credits: 50_000, weight: 1 },
];
/** Opening the chest on consecutive days adds 10% per day, up to +60% on day 7 and after. */
export const STREAK_MAX = 7;
export const streakBonus = (streak: number) => 1 + 0.1 * (Math.min(STREAK_MAX, Math.max(1, streak)) - 1);
/** Level-up reward: reaching level L once pays L × 100 credits. */
export const levelReward = (level: number) => level * 100 * 100;

type Row = { wagered: number; xp: number; raked: number; chest_day: number; chest_streak: number; level_claimed: number };
const row = (userId: number) => db.prepare('SELECT wagered, xp, raked, chest_day, chest_streak, level_claimed FROM users WHERE id = ?').get(userId) as Row;
const levelUnclaimed = (r: Row) => {
  const level = levelOf(r.wagered + r.xp).level;
  let sum = 0;
  for (let l = r.level_claimed + 1; l <= level; l++) sum += levelReward(l);
  return { level, sum };
};

export function rewards(userId: number, now = Date.now()) {
  const r = row(userId), day = Math.floor(now / DAY);
  const streak = r.chest_day === day - 1 || r.chest_day === day ? r.chest_streak : 0; // a missed day resets it
  const next = r.chest_day === day ? streak : streak + 1; // the streak the next chest counts as
  const lv = levelUnclaimed(r);
  return {
    rakeback: Math.floor((r.wagered - r.raked) * RAKEBACK), chestReady: r.chest_day < day, chestIn: (day + 1) * DAY - now,
    chest: CHEST.map(c => c.credits), streak, nextBonus: streakBonus(next), streakMax: STREAK_MAX,
    level: lv.level, levelClaimed: r.level_claimed, levelReward: lv.sum, nextLevelReward: levelReward(lv.level + 1),
  };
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
    const day = Math.floor(now / DAY), r = row(userId);
    if (r.chest_day >= day) throw new UserError('Come back tomorrow for the next chest');
    const streak = r.chest_day === day - 1 ? r.chest_streak + 1 : 1;
    let i = 0;
    for (let left = roll; left >= CHEST[i].weight; i++) left -= CHEST[i].weight;
    db.prepare('UPDATE users SET chest_day = ?, chest_streak = ? WHERE id = ?').run(day, streak, userId);
    const base = CHEST[i].credits * 100, amount = Math.floor(base * streakBonus(streak));
    return { index: i, base, amount, streak, balance: ledger(userId, amount, 'daily chest') };
  });
}

export function claimLevel(userId: number) {
  return tx(() => {
    const r = row(userId), lv = levelUnclaimed(r);
    if (lv.sum < 1) throw new UserError('Reach the next level to unlock its reward');
    db.prepare('UPDATE users SET level_claimed = ? WHERE id = ?').run(lv.level, userId);
    return { amount: lv.sum, level: lv.level, balance: ledger(userId, lv.sum, `level ${lv.level} reward`) };
  });
}

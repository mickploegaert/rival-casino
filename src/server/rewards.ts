import { randomInt } from 'node:crypto';
import { db, tx, UserError } from './db.ts';
import { ledger } from './account.ts';
import { levelOf, TIERS } from '../lib/levels.ts';
import { announceWin } from './chat.ts';

/** Rakeback: a share of everything wagered since the last claim. */
export const RAKEBACK = 0.005; // 0.5% of wagered, half the house edge
const DAY = 86_400_000;

/** Daily chest: one spin a day, the server draws the prize. Amounts in credits, weights sum to 1000. */
export const CHEST: { credits: number; weight: number }[] = [
  { credits: 100, weight: 380 }, { credits: 250, weight: 260 }, { credits: 500, weight: 170 }, { credits: 1_000, weight: 100 },
  { credits: 2_500, weight: 55 }, { credits: 5_000, weight: 25 }, { credits: 10_000, weight: 9 }, { credits: 50_000, weight: 1 },
];
/** The daily chest grows with your level tier: Bronze ×1 up to Rival ×12, each tier with its own chest. */
export const CHEST_TIERS = [1, 2, 3, 5, 8, 12];
const CHEST_LOOK = ['bronze', 'silver', 'gold', 'gold', 'gold', 'gold'];
const tierOf = (level: number) => TIERS.findLastIndex(t => level >= t.from);
/** Weekly chest: unlocked by a 7-day streak, once every 7 days. Credits, weights sum to 1000. */
export const WEEKLY: { credits: number; weight: number }[] = [
  { credits: 2_500, weight: 400 }, { credits: 5_000, weight: 300 }, { credits: 10_000, weight: 180 },
  { credits: 25_000, weight: 80 }, { credits: 50_000, weight: 35 }, { credits: 250_000, weight: 5 },
];
const draw = (table: { weight: number }[], roll: number) => { let i = 0; for (let left = roll; left >= table[i].weight; i++) left -= table[i].weight; return i; };
/** Opening the chest on consecutive days adds 10% per day, up to +60% on day 7 and after. */
export const STREAK_MAX = 7;
export const streakBonus = (streak: number) => 1 + 0.1 * (Math.min(STREAK_MAX, Math.max(1, streak)) - 1);
/** Level-up reward: reaching level L once pays L × 100 credits. */
export const levelReward = (level: number) => level * 100 * 100;

type Row = { wagered: number; xp: number; raked: number; chest_day: number; chest_streak: number; level_claimed: number; weekly_day: number };
const row = (userId: number) => db.prepare('SELECT wagered, xp, raked, chest_day, chest_streak, level_claimed, weekly_day FROM users WHERE id = ?').get(userId) as Row;
const weeklyIn = (r: Row, day: number, streak: number) => Math.max(0, STREAK_MAX - streak, r.weekly_day + 7 - day); // days until the weekly chest unlocks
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
  const lv = levelUnclaimed(r), t = tierOf(lv.level);
  return {
    tier: TIERS[t].name, tierMult: CHEST_TIERS[t], look: CHEST_LOOK[t], odds: CHEST.map(c => c.weight / 10),
    tiers: TIERS.map((x, i) => ({ name: x.name, from: x.from, mult: CHEST_TIERS[i], look: CHEST_LOOK[i] })),
    weekly: { in: weeklyIn(r, day, streak), prizes: WEEKLY.map(w => w.credits), odds: WEEKLY.map(w => w.weight / 10) },
    rakeback: Math.floor((r.wagered - r.raked) * RAKEBACK), chestReady: r.chest_day < day, chestIn: (day + 1) * DAY - now,
    chest: CHEST.map(c => c.credits * CHEST_TIERS[t]), streak, nextBonus: streakBonus(next), streakMax: STREAK_MAX,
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
    const i = draw(CHEST, roll), mult = CHEST_TIERS[tierOf(levelOf(r.wagered + r.xp).level)];
    db.prepare('UPDATE users SET chest_day = ?, chest_streak = ? WHERE id = ?').run(day, streak, userId);
    const base = CHEST[i].credits * mult * 100, amount = Math.floor(base * streakBonus(streak));
    announceWin(userId, 'chest', 0, amount, 0);
    return { index: i, base, amount, streak, balance: ledger(userId, amount, 'daily chest') };
  });
}

export function openWeekly(userId: number, now = Date.now(), roll = randomInt(1000)) {
  return tx(() => {
    const day = Math.floor(now / DAY), r = row(userId);
    const streak = r.chest_day === day - 1 || r.chest_day === day ? r.chest_streak : 0;
    if (weeklyIn(r, day, streak) > 0) throw new UserError('Open the daily chest 7 days in a row to unlock the weekly chest');
    const i = draw(WEEKLY, roll), amount = WEEKLY[i].credits * 100;
    db.prepare('UPDATE users SET weekly_day = ? WHERE id = ?').run(day, userId);
    announceWin(userId, 'weekly', 0, amount, 0);
    return { index: i, base: amount, amount, streak, balance: ledger(userId, amount, 'weekly chest') };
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

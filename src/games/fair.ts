// Provably fair outcomes for RIVAL Originals. Server-only: never ship server seeds to the client.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { plinkoTable, type Risk } from './plinko-table.ts';

export const HOUSE_EDGE = 0.01;
const RTP = 1 - HOUSE_EDGE;

export type Seeds = { serverSeed: string; clientSeed: string; nonce: number };

export const newServerSeed = () => randomBytes(32).toString('hex');
export const hashSeed = (serverSeed: string) => createHash('sha256').update(serverSeed).digest('hex');

/** Endless floats in [0, 1): 4 bytes each, 8 per HMAC round. Slots draw as many as they need. */
export function* floatStream({ serverSeed, clientSeed, nonce }: Seeds): Generator<number, never> {
  for (let round = 0; ; round++) {
    const h = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${round}`).digest();
    for (let i = 0; i < 32; i += 4) yield h[i] / 256 + h[i + 1] / 256 ** 2 + h[i + 2] / 256 ** 3 + h[i + 3] / 256 ** 4;
  }
}

/** The first `count` floats of the stream. */
export function floats(s: Seeds, count: number): number[] {
  const it = floatStream(s);
  return Array.from({ length: count }, () => it.next().value);
}

const floor2 = (x: number) => Math.floor(x * 100 + 1e-9) / 100;

/** Dice: roll 0.00–100.00. Over: win if roll > target (target 1–98). Under: win if roll < target (target 2–99). */
export function dice(s: Seeds, target: number, under = false) {
  const t = Math.round(target * 100) / 100; // two decimals, so the chance below is exact
  if (!(under ? t >= 2 && t <= 99 : t >= 1 && t <= 98)) throw new RangeError(under ? 'target must be 2–99' : 'target must be 1–98');
  const roll = Math.floor(floats(s, 1)[0] * 10001) / 100;
  const chance = (under ? t : 100 - t) / 100;
  return { roll, win: under ? roll < t : roll > t, multiplier: floor2(RTP / chance) };
}

/** Multiplier with P(result >= x) = RTP / x. Shared by Limbo and Crash. */
export const crashPoint = (f: number) => Math.max(1, floor2(RTP / (1 - f)));

/** Limbo: player wins `target`× if the result reaches it. */
export function limbo(s: Seeds, target: number) {
  if (!(target >= 1.01 && target <= 1_000_000)) throw new RangeError('target must be 1.01–1,000,000');
  const result = crashPoint(floats(s, 1)[0]);
  return { result, win: result >= target, multiplier: target };
}

/** Crash: one point per round, from the round's seeds. */
export const crash = (s: Seeds) => crashPoint(floats(s, 1)[0]);

/** Mines: Fisher–Yates over 25 tiles; the first `mines` tiles are mines. */
export function mines(s: Seeds, count: number): number[] {
  if (!(Number.isInteger(count) && count >= 1 && count <= 24)) throw new RangeError('mines must be 1–24');
  const tiles = Array.from({ length: 25 }, (_, i) => i);
  const f = floats(s, 24);
  for (let i = 0; i < 24; i++) {
    const j = i + Math.floor(f[i] * (25 - i));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles.slice(0, count).sort((a, b) => a - b);
}

/** Payout after `safe` revealed tiles: fair odds times RTP. */
export function minesMultiplier(count: number, safe: number) {
  let m = RTP;
  for (let i = 0; i < safe; i++) m *= (25 - i) / (25 - count - i);
  return floor2(m);
}

/** Plinko: each row bounces right if its float >= 0.5; the bucket is the number of rights. */
export function plinko(s: Seeds, rows = 8, risk: Risk = 'medium') {
  const path = floats(s, rows).map(f => (f >= 0.5 ? 1 : 0));
  const bucket = path.reduce<number>((a, b) => a + b, 0);
  return { path, bucket, multiplier: plinkoTable(rows, risk)[bucket] };
}

/** Towers: difficulty sets the doors per floor and how many of them are traps. */
export const TOWER_DIFFS = { easy: [4, 1], medium: [3, 1], hard: [2, 1], expert: [3, 2], master: [4, 3] } as const;
export type TowerDiff = keyof typeof TOWER_DIFFS;
export const TOWER_LEVELS = 9;
/** Trap columns per floor: a partial Fisher–Yates over the doors of each floor, one float per trap. */
export function towers(s: Seeds, cols = 4, traps = 1, levels = TOWER_LEVELS): number[][] {
  const f = floats(s, levels * traps);
  let k = 0;
  return Array.from({ length: levels }, () => {
    const d = Array.from({ length: cols }, (_, i) => i);
    for (let i = 0; i < traps; i++) { const j = i + Math.floor(f[k++] * (cols - i)); [d[i], d[j]] = [d[j], d[i]]; }
    return d.slice(0, traps).sort((a, b) => a - b);
  });
}
export const towersMultiplier = (cleared: number, cols = 4, traps = 1) => floor2(RTP * (cols / (cols - traps)) ** cleared);

/** Bull Run: a price that starts at 1000 and moves up or down by up to 0.5% every tick, with no drift (each step averages zero). */
export const BULL_TICKS = 120, BULL_TICK_MS = 250, BULL_MAX = 10_000;
export function bullPath(s: Seeds, ticks = BULL_TICKS) {
  let p = 1000;
  return [p, ...floats(s, ticks).map(f => (p = p * (1 + (f - 0.5) * 0.01)))];
}
/**
 * Settles a Bull Run bet up to tick `upto`: busts at the first tick where the move against you eats the stake,
 * cashes out at the first tick that reaches `target` (paid at the target, as in Crash), else pays the value at `upto`.
 * Value = RTP × (1 + leverage × move in your direction).
 */
export function bullSettle(path: number[], upto: number, leverage: number, up: boolean, target = 0) {
  const value = (i: number) => 1 + leverage * (up ? 1 : -1) * (path[i] / path[0] - 1);
  for (let i = 1; i <= upto; i++) {
    const v = value(i);
    if (v <= 0) return { tick: i, multiplier: 0, bust: true, hit: false };
    if (target && RTP * v >= target) return { tick: i, multiplier: Math.min(BULL_MAX, target), bust: false, hit: true };
  }
  return { tick: upto, multiplier: Math.min(BULL_MAX, floor2(RTP * value(upto))), bust: false, hit: false };
}

/** Rival Duel: you and the rival each roll 0.00–100.00; higher wins 1.98×, a tie returns the stake. */
export function duel(s: Seeds) {
  const [you, rival] = floats(s, 2).map(f => Math.floor(f * 10001) / 100);
  return { you, rival, multiplier: you > rival ? floor2(2 * RTP) : you === rival ? 1 : 0 };
}

/** Crash curve: multiplier after `ms` milliseconds, and the inverse. */
export const CRASH_RATE = 0.1; // per second: 2× at ~6.9s, 10× at ~23s
export const crashAt = (ms: number) => floor2(Math.exp((CRASH_RATE * ms) / 1000));
export const crashTime = (multiplier: number) => (Math.log(multiplier) / CRASH_RATE) * 1000;

/** Credits are integer units (1 credit = 100 units); payouts round down. */
export const payout = (wager: number, multiplier: number) => Math.floor((wager * Math.round(multiplier * 100)) / 100);

/** Blackjack: 52 independent card draws (infinite deck), more than any round can use. */
/** A fresh 6-deck shoe for every round, Fisher-Yates shuffled by the seed stream; cards come back as 0–51. */
export function blackjackDeck(s: Seeds) {
  const shoe = Array.from({ length: 312 }, (_, i) => i % 52);
  const f = floats(s, 311);
  for (let i = 0; i < 311; i++) { const j = i + Math.floor(f[i] * (312 - i)); [shoe[i], shoe[j]] = [shoe[j], shoe[i]]; }
  return shoe;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { floats, hashSeed, dice, limbo, crashPoint, mines, minesMultiplier, plinko, towers, towersMultiplier, bullPath, bullSettle, TOWER_LEVELS, BULL_TICKS } from './fair.ts';
import { plinkoTable, plinkoOdds, PLINKO_ROWS, PLINKO_RISKS } from './plinko-table.ts';

const seeds = (nonce: number) => ({ serverSeed: 'a'.repeat(64), clientSeed: 'rival', nonce });
const N = 200_000;

test('floats are deterministic, in [0,1), and span HMAC rounds', () => {
  const a = floats(seeds(1), 20);
  assert.deepEqual(a, floats(seeds(1), 20));
  assert.notDeepEqual(a, floats(seeds(2), 20));
  assert.equal(a.length, 20);
  assert.ok(a.every(f => f >= 0 && f < 1));
  assert.equal(new Set(a).size, 20);
  assert.match(hashSeed('x'), /^[0-9a-f]{64}$/);
});

test('dice returns about 99% to player', () => {
  let paid = 0;
  for (let n = 0; n < N; n++) { const r = dice(seeds(n), 50); if (r.win) paid += r.multiplier; }
  assert.ok(Math.abs(paid / N - 0.99) < 0.01, `rtp ${paid / N}`);
  assert.throws(() => dice(seeds(0), 99));
});

test('dice under returns about 99% and mirrors over', () => {
  let paid = 0;
  for (let n = 0; n < N; n++) { const r = dice(seeds(n), 25, true); if (r.win) paid += r.multiplier; }
  assert.ok(Math.abs(paid / N - 0.99) < 0.02, `rtp ${paid / N}`);
  assert.equal(dice(seeds(1), 25, true).multiplier, dice(seeds(1), 75).multiplier);
  assert.throws(() => dice(seeds(0), 1, true));
});

test('limbo returns about 99% to player and crash point never drops below 1', () => {
  let paid = 0;
  for (let n = 0; n < N; n++) { const r = limbo(seeds(n), 2); if (r.win) paid += r.multiplier; }
  assert.ok(Math.abs(paid / N - 0.99) < 0.015, `rtp ${paid / N}`);
  assert.equal(crashPoint(0), 1);
  assert.ok(crashPoint(0.999999) > 1000);
});

test('mines places distinct mines and pays fair odds minus edge', () => {
  const m = mines(seeds(7), 5);
  assert.equal(new Set(m).size, 5);
  assert.ok(m.every(t => t >= 0 && t < 25));
  assert.deepEqual(m, mines(seeds(7), 5));
  assert.equal(minesMultiplier(1, 1), 1.03); // 0.99 * 25/24
  assert.equal(minesMultiplier(24, 1), 24.75); // 0.99 * 25
});

test('every plinko table returns about 99% (98.9 to 99.2, as on Stake), and paths match buckets', () => {
  for (const rows of PLINKO_ROWS) for (const risk of PLINKO_RISKS) {
    const t = plinkoTable(rows, risk);
    const ev = t.reduce((s, m, i) => s + m * plinkoOdds(rows)[i], 0);
    assert.equal(t.length, rows + 1);
    assert.ok(ev > 0.989 && ev < 0.992, `${rows} ${risk} ev ${ev}`);
  }
  const r = plinko(seeds(3), 16, 'high');
  assert.equal(r.path.length, 16);
  assert.equal(r.multiplier, plinkoTable(16, 'high')[r.bucket]);
});

test('towers bombs are in range and multiplier compounds', () => {
  assert.equal(towers(seeds(4)).length, TOWER_LEVELS);
  assert.ok(towers(seeds(4)).every(f => f.length === 1 && f[0] >= 0 && f[0] < 4));
  assert.ok(towers(seeds(4), 2).every(f => f[0] === 0 || f[0] === 1));
  for (let n = 0; n < 50; n++) assert.ok(towers(seeds(n), 4, 3).every(f => f.length === 3 && new Set(f).size === 3 && f.every(c => c >= 0 && c < 4))); // master: 3 distinct traps
  assert.equal(towersMultiplier(9, 4, 3), Math.floor(0.99 * 4 ** 9 * 100) / 100);
  assert.equal(towersMultiplier(1, 2), 1.98); // hard: 0.99 * 2
  assert.equal(towersMultiplier(0), 0.99);
  assert.equal(towersMultiplier(2), 1.76); // 0.99 * (4/3)^2
});

test('duel returns about 99% and crash curve inverts', async () => {
  const { duel, crashAt, crashTime, payout } = await import('./fair.ts');
  let paid = 0;
  for (let n = 0; n < N; n++) paid += duel(seeds(n)).multiplier;
  assert.ok(Math.abs(paid / N - 0.99) < 0.01, `rtp ${paid / N}`);
  assert.equal(crashAt(0), 1);
  assert.equal(crashAt(crashTime(2)), 2);
  assert.equal(payout(1000, 1.98), 1980);
  assert.equal(payout(333, 1.5), 499);
});

test('bull run: path has no drift, busts and targets settle at the right tick, return is about 99%', () => {
  const path = bullPath(seeds(1));
  assert.equal(path.length, BULL_TICKS + 1);
  assert.ok(path.slice(1).every((p, i) => Math.abs(p / path[i] - 1) <= 0.005 + 1e-12));
  const flat = [1000, 1000, 1000];
  assert.equal(bullSettle(flat, 2, 50, true).multiplier, 0.99);
  assert.deepEqual(bullSettle([1000, 990, 1010], 2, 100, true), { tick: 1, multiplier: 0, bust: true, hit: false }); // -1% at 100x busts on tick 1
  assert.equal(bullSettle([1000, 1001, 1020], 2, 100, true, 2).tick, 2);
  assert.equal(bullSettle([1000, 1001, 1020], 2, 100, true, 2).multiplier, 2);
  // Holding to the end: the average return over many paths is the 99% RTP (the price has no drift).
  let sum = 0; const n = 4000;
  for (let i = 0; i < n; i++) sum += bullSettle(bullPath(seeds(i)), BULL_TICKS, 10, i % 2 === 0).multiplier;
  console.log('bull run return at 10x', sum / n);
  assert.ok(Math.abs(sum / n - 0.99) < 0.02, `return ${sum / n}`);
});

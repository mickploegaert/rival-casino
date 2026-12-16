import { test } from 'node:test';
import assert from 'node:assert/strict';
import { floats, hashSeed, dice, limbo, crashPoint, mines, minesMultiplier, plinko, PLINKO_8, towers, towersMultiplier } from './fair.ts';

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

test('plinko table has expected value under 1 and paths match buckets', () => {
  const p = [1, 8, 28, 56, 70, 56, 28, 8, 1].map(c => c / 256);
  const ev = PLINKO_8.reduce((s, m, i) => s + m * p[i], 0);
  assert.ok(ev > 0.98 && ev < 0.99, `ev ${ev}`);
  const r = plinko(seeds(3));
  assert.equal(r.path.length, 8);
  assert.equal(r.multiplier, PLINKO_8[r.bucket]);
});

test('towers bombs are in range and multiplier compounds', () => {
  assert.ok(towers(seeds(4)).every(c => c >= 0 && c < 4));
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spin, SLOT_IDS, SLOTS } from './slots.ts';
import { floatStream } from './fair.ts';

const rng = (nonce: number) => { const it = floatStream({ serverSeed: 'b'.repeat(64), clientSeed: 'slots', nonce }); return () => it.next().value; };

test('each slot returns roughly 96.5% over 150,000 seeded spins', () => {
  for (const id of SLOT_IDS) {
    let paid = 0;
    const N = 150_000;
    for (let n = 0; n < N; n++) paid += spin(id, rng(n)).multiplier;
    assert.ok(paid / N > 0.9 && paid / N < 1.02, `${id} rtp ${paid / N}`);
  }
});

test('spins are reproducible from seeds', () => {
  for (const id of SLOT_IDS) assert.deepEqual(spin(id, rng(42)), spin(id, rng(42)));
});

test('sevens: a board of sevens pays all five lines', () => {
  const r = spin('sevens', () => 0.9999);
  assert.equal(r.kind, 'lines');
  if (r.kind === 'lines') assert.equal(r.base.wins.length, 5);
  assert.equal(r.multiplier, Math.floor(5 * 50 * SLOTS.sevens.scale * 100 + 1e-9) / 100);
});

test('kingdoms: the last tumble has no wins, boards keep their size, wins are capped', () => {
  for (let n = 0; n < 200; n++) {
    const r = spin('kingdoms', rng(n));
    if (r.kind !== 'tumble') continue;
    assert.equal(r.steps.at(-1)!.wins.length, 0);
    assert.ok(r.steps.every(s => s.grid.length === 6 && s.grid.every(c => c.length === 5)));
    assert.ok(r.multiplier <= 5000);
  }
  const stuck = spin('kingdoms', () => 0); // every symbol identical: must still stop
  assert.ok(stuck.kind === 'tumble' && stuck.steps.length <= 51);
});

test('blades: three portals start eight free spins at double pay', () => {
  for (let n = 0; n < 5000; n++) {
    const r = spin('blades', rng(n));
    if (r.kind === 'lines' && r.base.scatters >= 3) { assert.equal(r.free.length, 8); return; }
  }
  assert.fail('no free spins in 5000 spins');
});

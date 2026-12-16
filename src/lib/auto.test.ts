import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStake } from './auto.ts';

test('auto-bet stake: reset, increase on loss (martingale), bad input', () => {
  const reset = { mode: 'reset' as const, pct: '0' };
  const double = { mode: 'increase' as const, pct: '100' };
  assert.equal(nextStake(1000, 4000, true, reset, double), 1000);
  assert.equal(nextStake(1000, 1000, false, reset, double), 2000);
  assert.equal(nextStake(1000, 1000, true, { mode: 'increase', pct: '12.5' }, reset), 1125);
  assert.equal(nextStake(1000, 1000, false, reset, { mode: 'increase', pct: '' }), 1000);
  assert.equal(nextStake(1, 1, false, reset, { mode: 'increase', pct: '10' }), 1);
});

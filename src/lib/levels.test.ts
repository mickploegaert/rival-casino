import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, xpFor } from './levels.ts';

test('levels: thresholds, tiers, cap and progress', () => {
  assert.equal(levelOf(0).level, 1);
  assert.equal(levelOf(0).tier, 'Bronze');
  assert.equal(levelOf(xpFor(2) * 100).level, 2);
  assert.equal(levelOf(xpFor(2) * 100 - 1).level, 1);
  assert.equal(levelOf(xpFor(10) * 100).tier, 'Silver');
  assert.equal(levelOf(1e15).level, 50);
  assert.equal(levelOf(1e15).tier, 'Rival');
  assert.equal(levelOf(1e15).progress, 1);
  const mid = levelOf(((xpFor(3) + xpFor(4)) / 2) * 100);
  assert.equal(mid.level, 3); assert.ok(Math.abs(mid.progress - 0.5) < 1e-9);
});

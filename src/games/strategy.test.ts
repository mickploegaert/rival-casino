import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hint } from './strategy.ts';

// cards: rank index + 13 * suit; A=0, 2=1 … 10=9, J=10, Q=11, K=12
const all = { split: true, double: true, surrender: true };
const none = { split: false, double: false, surrender: false };

test('basic strategy picks the textbook move', () => {
  assert.equal(hint([0, 13], 5, all), 'Split');            // A,A vs 6
  assert.equal(hint([9, 12], 5, all), 'Stand');            // 10,K never split
  assert.equal(hint([7, 20], 9, all), 'Split');            // 8,8 vs 10
  assert.equal(hint([8, 21], 6, all), 'Stand');            // 9,9 vs 7 stands
  assert.equal(hint([9, 5], 9, all), 'Surrender');         // 16 vs 10
  assert.equal(hint([9, 5], 9, none), 'Hit');              // 16 vs 10 without surrender
  assert.equal(hint([5, 4], 0, all), 'Double');            // 11 vs ace
  assert.equal(hint([0, 6], 4, all), 'Double');            // soft 18 vs 5
  assert.equal(hint([0, 6], 4, none), 'Stand');            // ...stand when you can't double
  assert.equal(hint([0, 6], 8, all), 'Hit');               // soft 18 vs 9
  assert.equal(hint([9, 1], 3, all), 'Stand');             // 12 vs 4
  assert.equal(hint([9, 1], 1, all), 'Hit');               // 12 vs 3
  assert.equal(hint([2, 3, 4], 9, all), 'Hit');            // 3+4+5 = 12 vs 10
});

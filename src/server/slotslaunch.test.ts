import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { signEmbed, signApi, normalize, listOf, iframeUrl } from './slotslaunch.ts';

test('signatures match the official PHP client payloads', () => {
  const h = (p: string) => createHmac('sha256', 'secret').update(p).digest('hex');
  assert.equal(signEmbed('secret', 45958, 1700000000, 'example.com'), h('45958\n1700000000\nexample.com'));
  assert.equal(signApi('secret', 'get', '/api/games', 1700000000), h('1700000000\nGET\n/api/games'));
});

test('iframe url carries token, expiry and signature', () => {
  process.env.SLOTSLAUNCH_API_KEY = 'k y'; process.env.SLOTSLAUNCH_API_SECRET = 's'; process.env.SLOTSLAUNCH_DOMAIN = 'www.site.test';
  const url = new URL(iframeUrl(12, 60, 1_000_000_000));
  assert.equal(url.pathname, '/iframe/12');
  assert.equal(url.searchParams.get('token'), 'k y');
  assert.equal(url.searchParams.get('exp'), String(1_000_000 + 60));
  assert.equal(url.searchParams.get('sig'), signEmbed('s', 12, 1_000_060, 'site.test'));
});

test('game objects in different shapes normalise; junk is dropped', () => {
  assert.deepEqual(normalize({ id: 7, name: 'Gold Rush', provider: { name: 'Studio A' }, thumb: 'https://x/t.jpg', type: 'slots' }),
    { id: 7, name: 'Gold Rush', provider: 'Studio A', thumb: 'https://x/t.jpg', type: 'slots' });
  assert.equal(normalize({ id: '8', title: 'B', provider_name: 'S', thumbnail: 'u' })!.provider, 'S');
  assert.equal(normalize({ id: 0, name: 'x' }), null);
  assert.equal(normalize({ id: 3 }), null);
  assert.equal(listOf({ data: [1, 2] }).length, 2);
  assert.equal(listOf([1]).length, 1);
  assert.equal(listOf({ nothing: 1 }).length, 0);
});

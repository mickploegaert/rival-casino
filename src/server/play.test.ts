import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.RIVAL_DB = ':memory:';
const { db } = await import('./db.ts');
const { createAccount, userByToken, rotateSeeds, revealedSeeds, refill, START_BALANCE } = await import('./account.ts');
const { play, openRound } = await import('./play.ts');
const fair = await import('../games/fair.ts');

const user = (name: string) => userByToken(createAccount(name))!;
const ledgerSum = (id: number) => (db.prepare('SELECT SUM(amount) AS s FROM ledger WHERE user_id = ?').get(id) as { s: number }).s;

test('accounts start with credits and unique names', () => {
  const u = user('alpha');
  assert.equal(u.balance, START_BALANCE);
  assert.throws(() => createAccount('ALPHA'), /taken/);
  assert.throws(() => createAccount('<script>'), /letters/);
});

test('dice settles atomically and the ledger matches the balance', () => {
  const u = user('bravo');
  for (let i = 0; i < 50; i++) play(u.id, { game: 'dice', wager: 1000, target: 50 });
  const bal = db.prepare('SELECT balance FROM users WHERE id = ?').get(u.id) as { balance: number };
  assert.equal(ledgerSum(u.id), bal.balance);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM bets WHERE user_id = ?').get(u.id) as { n: number }).n, 50);
});

test('a bet larger than the balance is refused and changes nothing', () => {
  const u = user('charlie');
  assert.throws(() => play(u.id, { game: 'dice', wager: START_BALANCE + 1, target: 50 }), /Not enough/);
  assert.equal(ledgerSum(u.id), START_BALANCE);
  assert.throws(() => play(u.id, { game: 'dice', wager: 1.5, target: 50 }), /Bet between/);
  assert.throws(() => play(u.id, { game: 'dice', wager: 100, target: 99 }), /target/);
});

test('mines: the server picks the mines, a hit busts, the open round hides them', () => {
  const u = user('delta');
  const s = play(u.id, { game: 'mines', action: 'start', wager: 1000, mines: 3 }) as Record<string, unknown>;
  assert.equal(s.mines, undefined);
  assert.throws(() => rotateSeeds(u.id, 'x'), /open round/);
  const seed = (db.prepare('SELECT seed FROM seeds WHERE user_id = ? AND revealed_at IS NULL').get(u.id) as { seed: string }).seed;
  const mines = fair.mines({ serverSeed: seed, clientSeed: u.client_seed, nonce: 0 }, 3);
  const safe = [...Array(25).keys()].find(t => !mines.includes(t))!;
  const r1 = play(u.id, { game: 'mines', action: 'reveal', tile: safe }) as Record<string, unknown>;
  assert.equal(r1.done, false);
  assert.equal(JSON.stringify(openRound(u.id, 'mines')).includes('"mines"'), false);
  const r2 = play(u.id, { game: 'mines', action: 'reveal', tile: mines[0] }) as Record<string, unknown>;
  assert.equal(r2.done, true);
  assert.equal(r2.payout, 0);
  assert.equal(openRound(u.id, 'mines'), null);
});

test('crash: cash out before the point pays, waiting past it busts', () => {
  const u = user('echo');
  const t0 = 1_000_000;
  play(u.id, { game: 'crash', action: 'start', wager: 1000 }, t0);
  const r = play(u.id, { game: 'crash', action: 'cashout' }, t0 + 10) as Record<string, number>;
  assert.equal(r.done, true);
  if (r.point > 1) assert.equal(r.payout, 1000); // 10ms in, the curve is still 1.00×
  play(u.id, { game: 'crash', action: 'start', wager: 1000 }, t0);
  const late = play(u.id, { game: 'crash', action: 'cashout' }, t0 + 10_000_000) as Record<string, number>;
  assert.equal(late.payout, 0);
});

test('rotating seeds reveals the old one, which reproduces past results', () => {
  const u = user('foxtrot');
  const bet = play(u.id, { game: 'dice', wager: 100, target: 50 }) as { roll: number };
  rotateSeeds(u.id, 'mine');
  const [old] = revealedSeeds(u.id) as { seed: string; hash: string }[];
  assert.equal(fair.hashSeed(old.seed), old.hash);
  assert.equal(fair.dice({ serverSeed: old.seed, clientSeed: u.client_seed, nonce: 0 }, 50).roll, bet.roll);
});

test('refill only when low', () => {
  const u = user('golf');
  assert.throws(() => refill(u.id), /below 100/);
  db.prepare('UPDATE users SET balance = 0 WHERE id = ?').run(u.id);
  assert.equal(refill(u.id), START_BALANCE);
  db.prepare('UPDATE users SET balance = 0 WHERE id = ?').run(u.id);
  assert.throws(() => refill(u.id), /10 minutes/);
});

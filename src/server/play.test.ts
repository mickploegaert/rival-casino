import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.RIVAL_DB = ':memory:';
const { db } = await import('./db.ts');
const { createAccount, userByToken, rotateSeeds, revealedSeeds, refill, login, logout, setPassword, takeBreak, START_BALANCE } = await import('./account.ts');
const crash = await import('./crash.ts');
const duels = await import('./duels.ts');
const { play, openRound } = await import('./play.ts');
const fair = await import('../games/fair.ts');

const user = (name: string) => userByToken(createAccount(name, 'password123'))!;
const bal = (id: number) => (db.prepare('SELECT balance FROM users WHERE id = ?').get(id) as { balance: number }).balance;
const ledgerSum = (id: number) => (db.prepare('SELECT SUM(amount) AS s FROM ledger WHERE user_id = ?').get(id) as { s: number }).s;

test('accounts start with credits and unique names', () => {
  const u = user('alpha');
  assert.equal(u.balance, START_BALANCE);
  assert.throws(() => createAccount('ALPHA', 'password123'), /taken/);
  assert.throws(() => createAccount('<script>', 'password123'), /letters/);
  assert.throws(() => createAccount('shorty', 'short'), /8 characters/);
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

test('sign in, wrong passwords are limited, sign out ends the session', () => {
  user('hotel');
  const t = login('HOTEL', 'password123');
  assert.equal(userByToken(t)!.name, 'hotel');
  for (let i = 0; i < 5; i++) assert.throws(() => login('hotel', 'nope-nope'), /wrong/);
  assert.throws(() => login('hotel', 'password123'), /Too many/);
  logout(t);
  assert.equal(userByToken(t), null);
  const legacy = user('india');
  setPassword(legacy.id, 'another-pass');
  assert.ok(login('india', 'another-pass'));
});

test('a break blocks every kind of bet', () => {
  const u = user('juliet');
  takeBreak(u.id, 24);
  assert.throws(() => play(u.id, { game: 'dice', wager: 100, target: 50 }), /break/);
  assert.throws(() => duels.createDuel(u.id, { wager: 100 }), /break/);
  assert.throws(() => takeBreak(u.id, 5), /day, a week/);
});

test('shared crash: bets only while open, cash-out by server time, losers settle at the crash', () => {
  const a = user('kilo'), b = user('lima'), c = user('mike');
  const t0 = Date.now();
  const snap = crash.snapshot(t0);
  assert.equal(snap.phase, 'betting');
  assert.equal(snap.point, undefined);
  crash.placeBet(a.id, 'kilo', { wager: 1000 }, t0);
  crash.placeBet(b.id, 'lima', { wager: 1000, auto: 1.01 }, t0);
  crash.placeBet(c.id, 'mike', { wager: 1000 }, t0);
  assert.throws(() => crash.placeBet(a.id, 'kilo', { wager: 1000 }, t0), /already/);
  const start = t0 + crash.BET_MS;
  assert.throws(() => crash.placeBet(user('november').id, 'november', { wager: 1000 }, start + 1), /open again/);
  const s = crash.snapshot(start + 1);
  const point = (db.prepare('SELECT point FROM crash_rounds WHERE id = ?').get(s.id) as { point: number }).point;
  if (point > 1) {
    const r = crash.cashOut(a.id, start + 1);
    assert.equal(r.cashedAt, 1);
    assert.equal(bal(a.id), START_BALANCE);
  }
  const crashed = start + Math.max(1, fair.crashTime(point)) + 1; // a 1.00× round crashes at take-off
  crash.tick(crashed);
  const end = crash.snapshot(crashed);
  assert.equal(end.phase, 'crashed');
  assert.equal(end.point, point);
  assert.equal(crash.roundPoint(end.seed!, end.id), point);
  assert.equal(bal(c.id), START_BALANCE - 1000);
  assert.equal(bal(b.id), START_BALANCE - 1000 + (point > 1.01 ? 1010 : 0));
  crash.tick(crashed + crash.PAUSE_MS);
  assert.equal(crash.snapshot(crashed + crash.PAUSE_MS).phase, 'betting');
});

test('pvp duel: stakes held, winner takes 1.98x, cancel refunds, own challenge refused', () => {
  const a = user('oscar'), b = user('papa');
  const { id } = duels.createDuel(a.id, { wager: 1000 });
  assert.equal(bal(a.id), START_BALANCE - 1000);
  assert.throws(() => duels.acceptDuel(a.id, id), /own/);
  const r = duels.acceptDuel(b.id, id);
  assert.throws(() => duels.acceptDuel(b.id, id), /beat you/);
  const total = bal(a.id) + bal(b.id);
  assert.equal(total, 2 * START_BALANCE - (r.you === r.rival ? 0 : 20)); // house keeps 1% of the pot
  const second = duels.createDuel(a.id, { wager: 500 });
  duels.cancelDuel(a.id, second.id);
  assert.equal(bal(a.id) + bal(b.id), total);
  const mine = duels.listDuels(a.id).mine as { seed: string | null; status: string }[];
  assert.ok(mine.find(d => d.status === 'done')!.seed);
});

test('towers difficulty and plinko rows are validated', () => {
  const u = user('quebec');
  assert.throws(() => play(u.id, { game: 'towers', action: 'start', wager: 100, difficulty: 'insane' }), /difficulty/);
  const t = play(u.id, { game: 'towers', action: 'start', wager: 100, difficulty: 'hard' }) as { doors: number; levels: number };
  assert.equal(t.doors, 2);
  assert.equal(t.levels, 9);
  assert.throws(() => play(u.id, { game: 'towers', action: 'pick', col: 2 }), /col/);
  assert.throws(() => play(u.id, { game: 'plinko', wager: 100, rows: 17 }), /rows/);
  const p = play(u.id, { game: 'plinko', wager: 100, rows: 16, risk: 'high' }) as { path: number[] };
  assert.equal(p.path.length, 16);
});

test('rotating seeds reveals the old one, which reproduces past results', () => {
  const u = user('foxtrot');
  const bet = play(u.id, { game: 'dice', wager: 100, target: 50 }) as { roll: number };
  rotateSeeds(u.id, 'mine');
  const [old] = revealedSeeds(u.id) as { seed: string; hash: string }[];
  assert.equal(fair.hashSeed(old.seed), old.hash);
  assert.equal(fair.dice({ serverSeed: old.seed, clientSeed: u.client_seed, nonce: 0 }, 50).roll, bet.roll);
});

test('refill adds 10,000 credits every time, through the ledger', () => {
  const u = user('golf');
  assert.equal(refill(u.id), START_BALANCE * 2);
  assert.equal(refill(u.id), START_BALANCE * 3);
  assert.equal(ledgerSum(u.id), bal(u.id));
});

test('chat: no word filter, begging mutes for 30 minutes, slow mode, replies and reports', async () => {
  const chat = await import('./chat.ts');
  const [a, b, c, d] = ['chat_a', 'chat_b', 'chat_c', 'chat_d'].map(user);
  assert.equal(chat.clean('what the fuck, see www.scam.com and scam.gg/x'), 'what the fuck, see [link removed] and [link removed]');
  for (const t of ['tip me pls', 'can i get some credits', 'anyone rain me plz', 'geef me geld aub', 'im broke help']) assert.ok(chat.isBegging(t), t);
  for (const t of ['what the fuck, gg', 'nice tip of the day', 'i want to play some mines', 'send it to 100x']) assert.ok(!chat.isBegging(t), t);
  const e = user('chat_e');
  assert.equal(chat.post(e.id, 'tip me pls', null, 1000).muted, chat.BEG_MUTE_MS);
  assert.throws(() => chat.post(e.id, 'sorry', null, 2000), /Muted/);
  chat.post(e.id, 'what the fuck', null, 1000 + chat.BEG_MUTE_MS);
  const t = 1_000_000;
  const { id } = chat.post(a.id, '  hello   all ', null, t);
  assert.throws(() => chat.post(a.id, 'again', null, t + 1000), /Slow mode/);
  chat.post(a.id, 'again', null, t + chat.SLOW_MODE_MS);
  assert.throws(() => chat.post(b.id, '', null, t), /Type/);
  assert.throws(() => chat.post(b.id, 'x'.repeat(201), null, t), /under/);
  chat.post(b.id, 'hi a', id, t);
  const reply = chat.messages().find(m => m.text === 'hi a')!;
  assert.equal(reply.reply_name, 'chat_a');
  assert.equal(chat.messages().find(m => m.id === id)!.text, 'hello all');
  assert.throws(() => chat.report(a.id, id), /own/);
  chat.report(b.id, id); chat.report(b.id, id); chat.report(c.id, id); // a repeat report does not count twice
  assert.ok(chat.messages().some(m => m.id === id));
  assert.equal(chat.report(d.id, id).hidden, true);
  assert.ok(!chat.messages().some(m => m.id === id));
  assert.deepEqual(chat.hiddenSince([id]), [id]);
});

test('blackjack: stake, double charges extra, settles once, deck reproducible from the revealed seed', () => {
  const u = user('blackjacker');
  let r: any = play(u.id, { game: 'blackjack', action: 'start', wager: 1000 });
  while (r.done) r = play(u.id, { game: 'blackjack', action: 'start', wager: 1000 }); // a dealt blackjack settles at once
  assert.throws(() => play(u.id, { game: 'blackjack', action: 'start', wager: 1000 }), /open hand/);
  assert.throws(() => play(u.id, { game: 'blackjack', action: 'fold' }), /Unknown action/);
  for (let rounds = 0; rounds < 40; rounds++) {
    if (rounds) r = play(u.id, { game: 'blackjack', action: 'start', wager: 1000, pair: rounds % 2 ? 100 : 0, trio: 100 });
    while (!r.done) {
      const h = r.hands[r.active];
      r = play(u.id, { game: 'blackjack', action: r.insurance === 'offer' ? 'insure' : r.canSurrender && h.total === 16 ? 'surrender'
        : r.canSplit ? 'split' : r.canDouble && h.total === 11 ? 'double' : h.total < 17 ? 'hit' : 'stand' });
    }
    assert.equal(r.over, true);
    assert.equal(r.balance, bal(u.id));
  }
  assert.equal(ledgerSum(u.id), bal(u.id)); // every credit movement is in the ledger
  const first = db.prepare("SELECT detail, nonce FROM bets WHERE user_id = ? AND game = 'blackjack' ORDER BY id LIMIT 1").get(u.id) as { detail: string; nonce: number };
  rotateSeeds(u.id, 'zz');
  const [old] = revealedSeeds(u.id) as { seed: string }[];
  const deck = fair.blackjackDeck({ serverSeed: old.seed, clientSeed: u.client_seed, nonce: first.nonce });
  const d = JSON.parse(first.detail);
  assert.deepEqual([d.player[0][0], d.dealer[0], d.dealer[1]], [deck[0], deck[1], deck[3]]); // a split moves your second card to hand 2
});

test('tips and rain move play money through the ledger and show in chat', async () => {
  const chat = await import('./chat.ts');
  const [a, b, c, d] = ['tip_a', 'tip_b', 'tip_c', 'tip_d'].map(user);
  const t = Date.now();
  assert.throws(() => chat.tip(a.id, 'tip_a', 10), /yourself/);
  assert.throws(() => chat.tip(a.id, 'nobody_here', 10), /No player/);
  assert.throws(() => chat.tip(a.id, 'tip_b', 0), /Amount/);
  assert.throws(() => chat.tip(a.id, 'tip_b', START_BALANCE), /Not enough/);
  chat.tip(a.id, '@tip_b', 25.5);
  assert.equal(bal(a.id), START_BALANCE - 2550);
  assert.equal(bal(b.id), START_BALANCE + 2550);
  // Rain only reaches people who chatted recently; d stays silent.
  chat.post(b.id, 'hi', null, t); chat.post(c.id, 'hey', null, t);
  const r = chat.rain(a.id, 100, t + 1000);
  assert.equal(r.people, 2); assert.equal(r.each, 5000);
  assert.equal(bal(c.id), START_BALANCE + 5000);
  assert.equal(bal(d.id), START_BALANCE);
  for (const u of [a, b, c, d]) assert.equal(ledgerSum(u.id), bal(u.id));
  const kinds = chat.messages().map(m => m.kind);
  assert.ok(kinds.includes('tip') && kinds.includes('rain'));
  assert.throws(() => chat.report(b.id, chat.messages().find(m => m.kind === 'tip')!.id), /Unknown/); // system lines cannot be reported
});

test('big wins reach the chat feed; wagered and stats add up', async () => {
  const chat = await import('./chat.ts');
  const { playerStats } = await import('./play.ts');
  const u = user('bigwinner');
  let big = 0;
  for (let i = 0; i < 30; i++) { // 250 × 12 pays 3,000 credits: over the $2,500 chat line
    const r = play(u.id, { game: 'limbo', wager: 25_000, target: 12 }) as { multiplier: number };
    if (r.multiplier >= 10) big++;
  }
  const wins = chat.messages().filter(m => m.kind === 'win' && m.name === 'bigwinner');
  assert.equal(wins.length, Math.min(big, 50));
  if (wins.length) assert.equal((wins[0].meta as { game: string }).game, 'limbo');
  const s = playerStats(u.id) as unknown as { totals: { bets: number; wagered: number; paid: number }; games: { game: string }[] };
  assert.equal(s.totals.bets, 30);
  assert.equal(s.totals.wagered, 750_000);
  assert.equal((db.prepare('SELECT wagered FROM users WHERE id = ?').get(u.id) as { wagered: number }).wagered, 750_000);
  assert.equal(bal(u.id), START_BALANCE - 750_000 + s.totals.paid);
});

test('profile pictures: real images only, size capped, removable', async () => {
  const { setAvatar, avatarOf } = await import('./account.ts');
  const u = user('avatar_user');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64');
  assert.ok(setAvatar(u.id, `data:image/png;base64,${png}`, 123) === 123);
  assert.equal(avatarOf(u.id)!.type, 'image/png');
  assert.throws(() => setAvatar(u.id, `data:image/jpeg;base64,${png}`), /not a real picture/);
  assert.throws(() => setAvatar(u.id, 'data:text/html;base64,PGI+'), /PNG, JPEG or WebP/);
  assert.throws(() => setAvatar(u.id, `data:image/png;base64,${Buffer.alloc(120_000, 0x89).toString('base64')}`), /too big|not a real/);
  setAvatar(u.id, null);
  assert.equal(avatarOf(u.id), undefined);
});

test('bull run: only past ticks are shown, cash out pays the value at the server tick, the last tick settles it', () => {
  const u = user('bullrunner');
  const t0 = 1_000_000;
  const start = play(u.id, { game: 'bullrun', action: 'start', wager: 1000, leverage: 10, dir: 'up' }, t0) as { path: number[]; tick: number; done: boolean };
  assert.equal(start.done, false);
  assert.equal(start.path.length, 1); // nothing of the future
  assert.throws(() => play(u.id, { game: 'bullrun', action: 'start', wager: 1000, leverage: 10, dir: 'up' }, t0), /open/);
  const mid = play(u.id, { game: 'bullrun', action: 'poll' }, t0 + 1000) as { path: number[]; done: boolean; bust?: boolean };
  if (!mid.done) assert.equal(mid.path.length, 5); // 4 ticks of 250 ms
  if (!mid.done) {
    const out = play(u.id, { game: 'bullrun', action: 'cashout' }, t0 + 1000) as { done: boolean; tick: number; payout: number; multiplier: number };
    assert.equal(out.done, true);
    assert.equal(out.tick, 4);
    assert.equal(out.payout, Math.floor(1000 * Math.round(out.multiplier * 100) / 100));
  }
  play(u.id, { game: 'bullrun', action: 'start', wager: 1000, leverage: 2, dir: 'down' }, t0 + 5000);
  const end = play(u.id, { game: 'bullrun', action: 'poll' }, t0 + 5000 + 31_000) as { done: boolean; tick: number };
  assert.equal(end.done, true);
  assert.ok(end.tick <= 120);
  assert.throws(() => play(u.id, { game: 'bullrun', action: 'start', wager: 1000, leverage: 5000, dir: 'up' }, t0), /leverage/);
});

test('daily missions count today\'s bets and pay XP once', async () => {
  const { missions, claim, today } = await import('./missions.ts');
  const u = user('missiontester');
  const now = Date.now();
  const m = today(now).list[0];
  assert.equal(new Set(today(now).list.map(x => x.id)).size, 3);
  assert.throws(() => claim(u.id, m.id, now), /Not finished/);
  const ins = db.prepare('INSERT INTO bets (user_id, game, wager, payout, multiplier, detail, seed_hash, client_seed, nonce, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (let i = 0; i < m.need; i++) ins.run(u.id, m.game ?? 'dice', 100, 5000, 50, '{}', 'h', 'c', i, now); // a 50× win satisfies every kind
  assert.equal(missions(u.id, now).list.find(x => x.id === m.id)!.have, m.need);
  claim(u.id, m.id, now);
  assert.equal((db.prepare('SELECT xp FROM users WHERE id = ?').get(u.id) as { xp: number }).xp, m.xp * 100);
  assert.throws(() => claim(u.id, m.id, now), /Already/);
});

test('rakeback pays 0.5% of new wagers once; the daily chest opens once a day', async () => {
  const r = await import('./rewards.ts');
  const u = user('rewards_a');
  assert.throws(() => r.claimRakeback(u.id), /Nothing/);
  play(u.id, { game: 'dice', wager: 100_000, target: 50 });
  assert.equal(r.rewards(u.id).rakeback, 500);
  const before = bal(u.id);
  assert.equal(r.claimRakeback(u.id).amount, 500);
  assert.equal(bal(u.id), before + 500);
  assert.throws(() => r.claimRakeback(u.id), /Nothing/);
  assert.equal(r.CHEST.reduce((s, c) => s + c.weight, 0), 1000);
  const day = 20_000 * 86_400_000;
  const c = r.openChest(u.id, day, 999);
  assert.equal(c.index, r.CHEST.length - 1);
  assert.equal(c.amount, c.base); // day 1 of a streak: no bonus
  assert.throws(() => r.openChest(u.id, day + 1000), /tomorrow/);
  const d2 = r.openChest(u.id, day + 86_400_000, 0);
  assert.deepEqual([d2.index, d2.streak, d2.amount], [0, 2, Math.floor(10_000 * 1.1)]);
  assert.equal(r.openChest(u.id, day + 3 * 86_400_000, 0).streak, 1); // a missed day starts over
});

test('weekly chest unlocks after 7 days in a row; chest prizes grow with the tier', async () => {
  const r = await import('./rewards.ts');
  const u = user('rewards_wk'), D = 86_400_000, day = 30_000 * D;
  assert.equal(r.WEEKLY.reduce((s, c) => s + c.weight, 0), 1000);
  for (let k = 0; k < 6; k++) r.openChest(u.id, day + k * D, 0);
  assert.throws(() => r.openWeekly(u.id, day + 5 * D), /7 days/);
  r.openChest(u.id, day + 6 * D, 0);
  assert.equal(r.openWeekly(u.id, day + 6 * D, 0).amount, r.WEEKLY[0].credits * 100);
  assert.throws(() => r.openWeekly(u.id, day + 7 * D), /7 days/); // once a week
  db.prepare('UPDATE users SET xp = ? WHERE id = ?').run(1000 * 81 * 100, u.id); // level 10 = Silver
  assert.equal(r.rewards(u.id, day + 8 * D).tierMult, 2);
  assert.equal(r.openChest(u.id, day + 8 * D, 0).base, r.CHEST[0].credits * 2 * 100);
});

test('level-up rewards pay each new level once', async () => {
  const r = await import('./rewards.ts');
  const u = user('rewards_lv');
  assert.throws(() => r.claimLevel(u.id), /next level/);
  db.prepare('UPDATE users SET xp = ? WHERE id = ?').run(1000 * 100 * 9, u.id); // 9,000 xp = level 4 (1000·(L−1)² ≤ xp)
  assert.equal(r.rewards(u.id).level, 4);
  assert.equal(r.claimLevel(u.id).amount, r.levelReward(2) + r.levelReward(3) + r.levelReward(4));
  assert.throws(() => r.claimLevel(u.id), /next level/);
});

test('private duel: only the invited player sees and accepts it', () => {
  const a = user('inviter'), b = user('invitee'), c = user('outsider');
  assert.throws(() => duels.createDuel(a.id, { wager: 500, to: 'inviter' }), /yourself/);
  assert.throws(() => duels.createDuel(a.id, { wager: 500, to: 'nobody-here' }), /No player/);
  const { id } = duels.createDuel(a.id, { wager: 500, to: 'INVITEE' });
  const seen = (uid: number) => (duels.listDuels(uid).open as { id: number }[]).some(d => d.id === id);
  assert.equal(seen(c.id), false);
  assert.equal(seen(b.id), true);
  assert.throws(() => duels.acceptDuel(c.id, id), /someone else/);
  assert.equal(duels.acceptDuel(b.id, id).id, id);
});

test('friends: follow, list with last game and invites, unfollow', async () => {
  const fr = await import('./friends.ts');
  const a = user('follower'), b = user('followed');
  assert.throws(() => fr.follow(a.id, 'follower'), /yourself/);
  fr.follow(a.id, 'followed'); fr.follow(a.id, 'followed'); // twice is fine
  play(b.id, { game: 'dice', wager: 100, target: 50 });
  duels.createDuel(b.id, { wager: 100, to: 'follower' });
  const l = fr.friends(a.id);
  assert.equal(l.friends.length, 1);
  assert.equal(l.friends[0].game, 'dice');
  assert.equal(l.friends[0].online, true);
  assert.equal(l.invites[0].name, 'followed');
  fr.unfollow(a.id, 'followed');
  assert.equal(fr.friends(a.id).friends.length, 0);
});

test('admin: only named admins; hide is reversible; mute blocks chat', async () => {
  const ad = await import('./admin.ts');
  const chat = await import('./chat.ts');
  const boss = user('bossman'), p = user('loudmouth');
  process.env.RIVAL_ADMINS = 'BossMan, someone';
  assert.equal(ad.isAdmin(boss), true);
  assert.equal(ad.isAdmin(p), false);
  assert.throws(() => ad.assertAdmin(p), /Admins only/);
  const { id } = chat.post(p.id, 'something rude', null, Date.now() - 60_000) as { id: number };
  ad.setHidden([id], true);
  assert.ok(!chat.messages().some(m => m.id === id));
  ad.setHidden([id], false);
  assert.ok(chat.messages().some(m => m.id === id));
  ad.mute('loudmouth', 10);
  assert.throws(() => chat.post(p.id, 'hello again', null), /Muted/);
  ad.mute('loudmouth', 0);
  assert.equal(chat.post(p.id, 'hello again', null).id > 0, true);
  delete process.env.RIVAL_ADMINS;
});

// Player-versus-player Rival Duel. The creator's stake commits a server seed (hash shown in the lobby);
// the accepter's own client seed completes the inputs, so neither side alone decides the rolls.
import { db, tx, UserError } from './db.ts';
import { ledger, assertCanPlay } from './account.ts';
import { recordBet, wagerOf, balanceOf } from './play.ts';
import * as fair from '../games/fair.ts';

const MAX_OPEN = 3;
type Duel = { id: number; creator_id: number; opponent_id: number | null; invite_id: number | null; wager: number; seed: string; hash: string; client_seed: string | null; status: string; creator_roll: number | null; opponent_roll: number | null };

export function createDuel(userId: number, b: Record<string, unknown>) {
  const wager = wagerOf(b);
  return tx(() => {
    assertCanPlay(userId);
    // b.to: challenge one player by name; only they see and can accept it
    const invite = b.to === undefined ? null : (db.prepare('SELECT id FROM users WHERE name = ?').get(String(b.to).slice(0, 32)) as { id: number } | undefined)?.id;
    if (invite === undefined) throw new UserError('No player with that name');
    if (invite === userId) throw new UserError('You cannot challenge yourself');
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM duels WHERE creator_id = ? AND status = 'open'").get(userId) as { n: number };
    if (n >= MAX_OPEN) throw new UserError(`You can have ${MAX_OPEN} open challenges at once`);
    const balance = ledger(userId, -wager, 'duel stake');
    const seed = fair.newServerSeed();
    const { id } = db.prepare('INSERT INTO duels (creator_id, wager, seed, hash, created_at, invite_id) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
      .get(userId, wager, seed, fair.hashSeed(seed), Date.now(), invite) as { id: number };
    return { id, balance };
  });
}

export function cancelDuel(userId: number, id: unknown) {
  return tx(() => {
    const d = db.prepare("SELECT * FROM duels WHERE id = ? AND creator_id = ? AND status = 'open'").get(id as number, userId) as Duel | undefined;
    if (!d) throw new UserError('That challenge is no longer open');
    db.prepare("UPDATE duels SET status = 'cancelled', settled_at = ? WHERE id = ?").run(Date.now(), d.id);
    return { balance: ledger(userId, d.wager, 'duel stake returned') };
  });
}

export function acceptDuel(userId: number, id: unknown) {
  return tx(() => {
    assertCanPlay(userId);
    const d = db.prepare("SELECT * FROM duels WHERE id = ? AND status = 'open'").get(id as number) as Duel | undefined;
    if (!d) throw new UserError('Someone beat you to it, or it was withdrawn');
    if (d.creator_id === userId) throw new UserError('You cannot accept your own challenge');
    if (d.invite_id !== null && d.invite_id !== userId) throw new UserError('That challenge is for someone else');
    ledger(userId, -d.wager, 'duel stake');
    const me = db.prepare('SELECT name, client_seed FROM users WHERE id = ?').get(userId) as { name: string; client_seed: string };
    const creator = db.prepare('SELECT name FROM users WHERE id = ?').get(d.creator_id) as { name: string };
    const r = fair.duel({ serverSeed: d.seed, clientSeed: me.client_seed, nonce: d.id });
    db.prepare("UPDATE duels SET status = 'done', opponent_id = ?, client_seed = ?, creator_roll = ?, opponent_roll = ?, settled_at = ? WHERE id = ?")
      .run(userId, me.client_seed, r.you, r.rival, Date.now(), d.id);
    const p = { hash: d.hash, clientSeed: me.client_seed, nonce: d.id };
    const creatorMult = r.you > r.rival ? 1.98 : r.you === r.rival ? 1 : 0;
    const opponentMult = r.rival > r.you ? 1.98 : r.you === r.rival ? 1 : 0;
    recordBet(d.creator_id, 'duel', d.wager, creatorMult, { pvp: d.id, vs: me.name, you: r.you, rival: r.rival }, p);
    recordBet(userId, 'duel', d.wager, opponentMult, { pvp: d.id, vs: creator.name, you: r.rival, rival: r.you }, p);
    return { id: d.id, you: r.rival, rival: r.you, vs: creator.name, multiplier: opponentMult, payout: fair.payout(d.wager, opponentMult), balance: balanceOf(userId) };
  });
}

/** Open challenges for the lobby, plus the player's own recent duels with revealed seeds. */
export function listDuels(userId?: number) {
  // public challenges, plus private ones sent to (or by) this player; `invited` marks a challenge sent to them
  const open = db.prepare(`SELECT d.id, d.wager, d.hash, d.created_at, u.name, d.invite_id = ? AS invited, i.name AS invitee FROM duels d JOIN users u ON u.id = d.creator_id LEFT JOIN users i ON i.id = d.invite_id
    WHERE d.status = 'open' AND (d.invite_id IS NULL OR d.invite_id = ? OR d.creator_id = ?) ORDER BY invited DESC, d.id DESC LIMIT 30`).all(userId ?? -1, userId ?? -1, userId ?? -1);
  const mine = userId ? db.prepare(`
    SELECT d.id, d.wager, d.status, d.hash, d.created_at, d.settled_at, d.creator_roll, d.opponent_roll, d.client_seed,
      CASE WHEN d.status = 'done' THEN d.seed END AS seed, d.creator_id = ? AS mine_created, c.name AS creator, o.name AS opponent
    FROM duels d JOIN users c ON c.id = d.creator_id LEFT JOIN users o ON o.id = d.opponent_id
    WHERE d.creator_id = ? OR d.opponent_id = ? ORDER BY d.id DESC LIMIT 10`).all(userId, userId, userId) : [];
  return { open, mine };
}

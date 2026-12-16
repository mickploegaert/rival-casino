'use client';
import { useEffect, useState } from 'react';
import { useBet, WagerInput, Stat, Proof, Err } from './kit';
import { Gem, Mine } from './icons';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';

type Round = { wager: number; count: number; revealed: number[]; multiplier: number; next: number };
type Res = Partial<Round> & { done: boolean; mines?: number[]; hit?: number; payout?: number; balance?: number; nonce?: number };

export default function Mines() {
  const b = useBet();
  const [count, setCount] = useState(3);
  const [round, setRound] = useState<Round | null>(null);
  const [end, setEnd] = useState<{ mines: number[]; revealed: number[]; hit?: number; payout: number } | null>(null);
  const [nonce, setNonce] = useState<number>();

  useEffect(() => { api<{ round: Round | null }>('/api/play?game=mines').then(r => r.round && setRound(r.round)).catch(() => {}); }, []);

  function apply(r: Res, revealed: number[]) {
    if (r.balance !== undefined) b.wallet.setBalance(r.balance); // only start and finish carry a balance
    if (r.nonce !== undefined) setNonce(r.nonce);
    if (r.done) {
      setEnd({ mines: r.mines ?? [], revealed, hit: r.hit, payout: r.payout ?? 0 });
      setRound(null);
      r.payout ? sfx.win() : sfx.lose();
    } else setRound(r as Round);
  }

  async function start() {
    sfx.click();
    const r = await b.send<Res>({ game: 'mines', action: 'start', wager: b.units, mines: count });
    if (r) { setEnd(null); apply(r, []); }
  }
  async function reveal(tile: number) {
    const r = await b.send<Res>({ game: 'mines', action: 'reveal', tile });
    if (!r) return;
    if (!r.done || r.payout) sfx.gem();
    apply(r, [...(round?.revealed ?? []), tile]);
  }
  async function cashout() {
    const r = await b.send<Res>({ game: 'mines', action: 'cashout' });
    if (r) apply(r, round?.revealed ?? []);
  }

  const shownRevealed = round?.revealed ?? end?.revealed ?? [];
  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!round || b.busy} />
        <div>
          <label htmlFor="mine-count">Mines</label>
          <select id="mine-count" value={round?.count ?? count} disabled={!!round} onChange={e => setCount(+e.target.value)}>
            {Array.from({ length: 24 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </div>
        {round && <div className="stats">
          <Stat label="Current" value={x(round.multiplier)} />
          <Stat label="Next tile" value={x(round.next)} />
        </div>}
        {round
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy || !round.revealed.length}>
              {round.revealed.length ? `Cash out ${fmt(Math.floor(round.wager * Math.round(round.multiplier * 100) / 100))}` : 'Pick a tile'}
            </button>
          : <button className="rv-btn big-btn" onClick={start} disabled={b.busy}>Start</button>}
        <Err text={b.err} />
        {end && <p className={`result-note ${end.payout ? 'win-text' : 'lose-text'}`}>{end.payout ? `Banked ${fmt(end.payout)}` : 'Boom. The board is revealed.'}</p>}
        <Proof nonce={nonce} />
      </div>
      <div className="stage">
        <div className="mines-grid">
          {Array.from({ length: 25 }, (_, i) => {
            const gem = shownRevealed.includes(i) && i !== end?.hit;
            const mine = !!end?.mines.includes(i);
            const cls = gem ? 'gem' : mine ? 'mine' : end ? 'dim' : '';
            return (
              <button key={i} className={`tile ${cls}`} aria-label={`Tile ${i + 1}${gem ? ', gem' : mine ? ', mine' : ''}`}
                disabled={!round || b.busy || gem} onClick={() => reveal(i)}>
                {gem ? <Gem /> : mine ? <Mine /> : end ? <Gem /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

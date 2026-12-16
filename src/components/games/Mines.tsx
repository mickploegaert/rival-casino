'use client';
import { useEffect, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField, WinCard } from './kit';
import { Gem, Mine } from './icons';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Round = { wager: number; count: number; revealed: number[]; multiplier: number; next: number };
type Res = Partial<Round> & { done: boolean; mines?: number[]; hit?: number; payout?: number; balance?: number; nonce?: number };
type End = { mines: number[]; revealed: number[]; hit?: number; payout: number; count: number; multiplier: number };

// Same formula the server pays with (src/games/fair.ts minesMultiplier): 99% of fair odds, rounded down.
const multiplier = (count: number, safe: number) => {
  let m = 0.99;
  for (let i = 0; i < safe; i++) m *= (25 - i) / (25 - count - i);
  return Math.floor(m * 100 + 1e-9) / 100;
};

export default function Mines() {
  const b = useBet();
  const [count, setCount] = useState(3);
  const [round, setRound] = useState<Round | null>(null);
  const [end, setEnd] = useState<End | null>(null);
  const [nonce, setNonce] = useState<number>();

  useEffect(() => { api<{ round: Round | null }>('/api/play?game=mines').then(r => r.round && setRound(r.round)).catch(() => {}); }, []);

  function apply(r: Res, revealed: number[], c: number) {
    if (r.balance !== undefined) b.wallet.setBalance(r.balance); // only start and finish carry a balance
    if (r.nonce !== undefined) setNonce(r.nonce);
    if (r.done) {
      setEnd({ mines: r.mines ?? [], revealed, hit: r.hit, payout: r.payout ?? 0, count: c, multiplier: r.multiplier ?? 0 });
      setRound(null);
      r.payout ? (sfx.win(), showWin('mines', r.multiplier ?? 0, r.payout)) : sfx.lose();
    } else setRound(r as Round);
  }

  async function start() {
    sfx.click();
    const r = await b.send<Res>({ game: 'mines', action: 'start', wager: b.units, mines: count });
    if (r) { setEnd(null); apply(r, [], count); }
  }
  async function reveal(tile: number) {
    if (!round) return;
    const r = await b.send<Res>({ game: 'mines', action: 'reveal', tile });
    if (!r) return;
    if (!r.done || r.payout) sfx.gem();
    apply(r, [...round.revealed, tile], round.count);
  }
  async function cashout() {
    const r = await b.send<Res>({ game: 'mines', action: 'cashout' });
    if (r && round) apply(r, round.revealed, round.count);
  }
  const randomPick = () => {
    const free = Array.from({ length: 25 }, (_, i) => i).filter(i => !round?.revealed.includes(i));
    reveal(free[Math.floor(Math.random() * free.length)]);
  };
  const clear = () => setEnd(null);

  const c = round?.count ?? count;
  const shownRevealed = round?.revealed ?? end?.revealed ?? [];
  const max = multiplier(c, 25 - c);
  return (
    <div className="game">
      <div className="controls">
        <div className="seg" role="tablist"><button type="button" role="tab" aria-selected="true" className="on">Manual</button><button type="button" role="tab" aria-selected="false" disabled title="Auto is not available for Mines">Auto</button></div>
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!round || b.busy} />
        <div>
          <div className="slider-head"><label htmlFor="mine-count">Mines</label><span className="counts"><span className="mine-c"><Mine />{c}</span><span className="gem-c"><Gem />{25 - c}</span></span></div>
          <input id="mine-count" className="mines-range" type="range" min={1} max={24} value={c} disabled={!!round} onChange={e => setCount(+e.target.value)}
            style={{ '--p': `${((c - 1) / 23) * 100}%` } as React.CSSProperties} aria-valuetext={`${c} mines, ${25 - c} gems`} />
        </div>
        {round
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy || !round.revealed.length}>
              {round.revealed.length ? `Cash out ${fmt(Math.floor(round.wager * Math.round(round.multiplier * 100) / 100))}` : 'Pick a tile'}
            </button>
          : <button className="rv-btn big-btn" onClick={start} disabled={b.busy}>Bet</button>}
        <button className="rv-btn ghost" type="button" onClick={randomPick} disabled={!round || b.busy}>Random pick</button>
        <ProfitField wager={round?.wager ?? b.units} multiplier={round?.multiplier ?? 1} />
        {round && <p className="small mut" style={{ margin: 0 }}>Next gem pays {x(round.next)}</p>}
        <Err text={b.err} />
        {end && <p className={`result-note ${end.payout ? 'win-text' : 'lose-text'}`}>{end.payout ? `Banked ${fmt(end.payout)}` : 'Boom. The board is revealed.'}</p>}
        <Proof nonce={nonce} />
      </div>
      <div className="stage mines-stage">
        <div className={`mines-grid ${end?.hit !== undefined ? 'shake' : ''}`}>
          {Array.from({ length: 25 }, (_, i) => {
            const gem = shownRevealed.includes(i) && i !== end?.hit;
            const mine = !!end?.mines.includes(i);
            const open = gem || mine || !!end;
            const picked = shownRevealed.includes(i);
            const cls = gem ? 'gem' : mine ? (i === end?.hit ? 'mine boom' : 'mine') : end ? 'dim' : '';
            return (
              <button key={i} className={`tile3d ${open ? 'open' : ''} ${end && !picked && i !== end.hit ? 'rest' : ''} ${cls}`} aria-label={`Tile ${i + 1}${gem ? ', gem' : mine ? ', mine' : ''}`}
                disabled={!round || b.busy || gem} onClick={() => reveal(i)} style={{ "--i": i } as React.CSSProperties}>
                <span className="face front" />
                <span className="face back">{mine ? <Mine /> : open ? <Gem /> : null}</span>
              </button>
            );
          })}
        </div>
        {end && end.payout > 0 && <WinCard multiplier={end.multiplier} payout={end.payout} />}
        {end && <button type="button" className="ghost-corner left" onClick={start} disabled={b.busy}>Repeat</button>}
        {end && <button type="button" className="ghost-corner right" onClick={clear}>Clear</button>}
        <span className="max-pill">Max multiplier {x(max)}</span>
      </div>
    </div>
  );
}

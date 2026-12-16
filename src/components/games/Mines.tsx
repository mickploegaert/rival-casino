'use client';
import { useEffect, useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Proof, Err, ProfitField } from './kit';
import { Gem, Mine } from './icons';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin, noteResult } from '@/lib/winToast';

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
  const a = useAuto();
  const [sel, setSel] = useState<number[]>([]); // auto mode: the tiles every bet opens
  const auto = a.mode === 'auto';

  useEffect(() => { api<{ round: Round | null }>('/api/play?game=mines').then(r => r.round && setRound(r.round)).catch(() => {}); }, []);

  function apply(r: Res, revealed: number[], c: number) {
    if (r.balance !== undefined) b.wallet.setBalance(r.balance); // only start and finish carry a balance
    if (r.nonce !== undefined) setNonce(r.nonce);
    if (r.done) {
      setEnd({ mines: r.mines ?? [], revealed, hit: r.hit, payout: r.payout ?? 0, count: c, multiplier: r.multiplier ?? 0 });
      setRound(null);
      r.payout ? (sfx.cashout(), showWin('mines', r.multiplier ?? 0, r.payout)) : sfx.boom();
      noteResult('mines', r.payout ? r.multiplier ?? 0 : 0, !!r.payout);
    } else setRound(r as Round);
  }

  async function start(units = b.units) {
    sfx.click();
    const r = await b.send<Res>({ game: 'mines', action: 'start', wager: units, mines: count });
    if (r) { setEnd(null); apply(r, [], count); }
    return r;
  }
  /** One auto bet: open the chosen tiles one by one, cash out if none was a mine. */
  async function autoOnce(units = b.units) {
    if (!sel.length) { b.setErr('Pick the tiles to open first.'); return null; }
    if (sel.length > 25 - count) { b.setErr(`Pick at most ${25 - count} tiles with ${count} mines.`); return null; }
    let last = await start(units);
    if (!last) return null;
    const opened: number[] = [];
    for (const tile of sel) {
      const r = await b.send<Res>({ game: 'mines', action: 'reveal', tile });
      if (!r) return null;
      opened.push(tile);
      if (!r.done || r.payout) sfx.gem(opened.length);
      apply(r, [...opened], count);
      last = r;
      if (r.done) break;
      await new Promise(res => setTimeout(res, 110));
    }
    if (!last.done) { const r = await b.send<Res>({ game: 'mines', action: 'cashout' }); if (!r) return null; apply(r, opened, count); last = r; }
    return { wager: units, payout: last.payout ?? 0 };
  }
  const toggle = (tile: number) => { setEnd(null); setSel(l => l.includes(tile) ? l.filter(t => t !== tile) : l.length < 25 - count ? [...l, tile] : l); };
  async function reveal(tile: number) {
    if (!round) return;
    const r = await b.send<Res>({ game: 'mines', action: 'reveal', tile });
    if (!r) return;
    if (!r.done || r.payout) sfx.gem(round.revealed.length + 1);
    apply(r, [...round.revealed, tile], round.count);
  }
  async function cashout() {
    const r = await b.send<Res>({ game: 'mines', action: 'cashout' });
    if (r && round) apply(r, round.revealed, round.count);
  }
  const randomPick = () => {
    if (auto) { const free = Array.from({ length: 25 }, (_, i) => i).filter(i => !sel.includes(i)); if (free.length && sel.length < 25 - count) toggle(free[Math.floor(Math.random() * free.length)]); return; }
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
        <div className={round ? 'locked' : ''}><AutoFields a={a} /></div>
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!round || b.busy || a.running} />
        <div>
          <div className="slider-head"><label htmlFor="mine-count">Mines</label><span className="counts"><span className="mine-c"><Mine />{c}</span><span className="gem-c"><Gem />{25 - c}</span></span></div>
          <input id="mine-count" className="mines-range" type="range" min={1} max={24} value={c} disabled={!!round || a.running} onChange={e => { setCount(+e.target.value); setSel(l => l.slice(0, 25 - +e.target.value)); }}
            style={{ '--p': `${((c - 1) / 23) * 100}%` } as React.CSSProperties} aria-valuetext={`${c} mines, ${25 - c} gems`} />
        </div>
        {round && !a.running
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy || !round.revealed.length}>
              {round.revealed.length ? `Cash out ${fmt(Math.floor(round.wager * Math.round(round.multiplier * 100) / 100))}` : 'Pick a tile'}
            </button>
          : <BetButton a={a} b={b} busy={b.busy || !!round} label="Bet" once={auto ? autoOnce : async u => { await start(u); return null; }} />}
        <button className="rv-btn ghost" type="button" onClick={randomPick} disabled={b.busy || (auto ? a.running || !!round : !round)}>Random pick</button>
        {auto && !a.running && <p className="small mut" style={{ margin: 0 }}>{sel.length ? `${sel.length} tile${sel.length === 1 ? '' : 's'} picked, pays ${x(multiplier(count, sel.length))} if all are gems.` : 'Pick the tiles every bet opens.'}</p>}
        <ProfitField wager={round?.wager ?? b.units} multiplier={round?.multiplier ?? 1} />
        {round && <p className="small mut" style={{ margin: 0 }}>Next gem pays {x(round.next)}</p>}
        <Err text={b.err} />
        {end && <p className={`result-note ${end.payout ? 'win-text' : 'lose-text'}`}>{end.payout ? `Banked $${fmt(end.payout)}` : 'Boom. The board is revealed.'}</p>}
        <Proof nonce={nonce} />
      </div>
      <div className="stage mines-stage">
        <div className={`mines-grid ${end?.hit !== undefined ? 'shake' : ''}`} style={{ '--streak': Math.min(shownRevealed.length, 12) } as React.CSSProperties}>
          {Array.from({ length: 25 }, (_, i) => {
            const gem = shownRevealed.includes(i) && i !== end?.hit;
            const mine = !!end?.mines.includes(i);
            const open = gem || mine || !!end;
            const picked = shownRevealed.includes(i);
            const cls = gem ? 'gem' : mine ? (i === end?.hit ? 'mine boom' : 'mine') : end ? 'dim' : '';
            return (
              <button key={i} className={`tile3d ${open ? 'open' : ''} ${end && !picked && i !== end.hit ? 'rest' : ''} ${cls} ${auto && !open && sel.includes(i) ? 'sel' : ''}`}
                aria-label={`Tile ${i + 1}${gem ? ', gem' : mine ? ', mine' : auto && sel.includes(i) ? ', picked for auto' : ''}`} aria-pressed={auto ? sel.includes(i) : undefined}
                disabled={auto ? a.running || !!round || b.busy : !round || b.busy || gem} onClick={() => auto ? toggle(i) : reveal(i)} style={{ "--i": i } as React.CSSProperties}>
                <span className="face front" />
                <span className="face back">{mine ? <Mine /> : gem ? <i className="gem-spin" /> : open ? <Gem /> : null}{i === end?.hit && <i className="mine-fire" />}</span>
              </button>
            );
          })}
        </div>
        {end && !auto && <button type="button" className="ghost-corner left" onClick={() => start()} disabled={b.busy}>Repeat</button>}
        {end && !a.running && <button type="button" className="ghost-corner right" onClick={() => { clear(); if (auto) setSel([]); }}>Clear</button>}
        <span className="max-pill">Max multiplier {x(max)}</span>
      </div>
    </div>
  );
}

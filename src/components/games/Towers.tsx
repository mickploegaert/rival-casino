'use client';
import { useEffect, useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Proof, Err, ProfitField } from './kit';
import { Chest, Skull } from './towers/Items';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin, noteResult } from '@/lib/winToast';

// Must match TOWER_DIFFS and TOWER_LEVELS in src/games/fair.ts: [doors per floor, traps per floor].
const DIFFS = { easy: [4, 1], medium: [3, 1], hard: [2, 1], expert: [3, 2], master: [4, 3] } as const;
type Diff = keyof typeof DIFFS;
const LEVELS = 9;
const mult = (l: number, d: Diff) => { const [c, t] = DIFFS[d]; return Math.floor(0.99 * (c / (c - t)) ** l * 100 + 1e-9) / 100; };
type Round = { wager: number; difficulty: Diff; doors: number; level: number; picks: number[]; multiplier: number; next: number };
type Res = Partial<Round> & { done: boolean; bombs?: number[][]; payout?: number; balance?: number; nonce?: number; multiplier?: number };
type End = { bombs: number[][]; picks: number[]; payout: number; multiplier: number; diff: Diff };

export default function Towers() {
  const b = useBet();
  const a = useAuto();
  const [diff, setDiff] = useState<Diff>('easy');
  const [floors, setFloors] = useState(3); // auto: floors to climb before cashing out
  const [round, setRound] = useState<Round | null>(null);
  const [end, setEnd] = useState<End | null>(null);
  const [nonce, setNonce] = useState<number>();
  const auto = a.mode === 'auto';

  useEffect(() => { api<{ round: Round | null }>('/api/play?game=towers').then(r => { if (r.round) { setRound(r.round); setDiff(r.round.difficulty); } }).catch(() => {}); }, []);

  function apply(r: Res, picks: number[], d: Diff) {
    if (r.balance !== undefined) b.wallet.setBalance(r.balance); // only start and finish carry a balance
    if (r.nonce !== undefined) setNonce(r.nonce);
    if (r.done) {
      setEnd({ bombs: r.bombs ?? [], picks, payout: r.payout ?? 0, multiplier: r.multiplier ?? 0, diff: d });
      setRound(null);
      if (r.payout) { sfx.cashout(); showWin('towers', r.multiplier ?? 0, r.payout); } else sfx.curse();
      noteResult('towers', r.payout ? r.multiplier ?? 0 : 0, !!r.payout);
    } else setRound(r as Round);
  }
  async function start(units = b.units) {
    sfx.click();
    const r = await b.send<Res>({ game: 'towers', action: 'start', wager: units, difficulty: diff });
    if (r) { setEnd(null); apply(r, [], diff); }
    return r;
  }
  async function pick(col: number, cur = round) {
    if (!cur) return null;
    const picks = [...cur.picks, col];
    const r = await b.send<Res>({ game: 'towers', action: 'pick', col });
    if (!r) return null;
    if (!r.done || r.payout) sfx.chest(picks.length);
    apply(r, picks, cur.difficulty);
    return r;
  }
  async function cashout() {
    const r = await b.send<Res>({ game: 'towers', action: 'cashout' });
    if (r) apply(r, round?.picks ?? [], round?.difficulty ?? diff);
    return r;
  }
  /** One auto bet: climb `floors` floors with random doors, then cash out. */
  async function autoOnce(units = b.units) {
    let cur = (await start(units)) as Res | null;
    if (!cur) return null;
    for (let f = 0; f < floors && !cur.done; f++) {
      await new Promise(res => setTimeout(res, 160));
      const r = await pick(Math.floor(Math.random() * DIFFS[diff][0]), cur as Round);
      if (!r) return null;
      cur = r;
    }
    if (!cur.done) { const r = await cashout(); if (!r) return null; cur = r; }
    return { wager: units, payout: cur.payout ?? 0 };
  }

  const d = round?.difficulty ?? end?.diff ?? diff;
  const doors = DIFFS[d][0];
  const picks = round?.picks ?? end?.picks ?? [];
  return (
    <div className="game">
      <div className="controls">
        <div className={round && !a.running ? 'locked' : ''}><AutoFields a={a} /></div>
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!round || b.busy || a.running} />
        <div>
          <label>Difficulty</label>
          <div className="seg seg-5">{(Object.keys(DIFFS) as Diff[]).map(k => (
            <button key={k} type="button" className={d === k ? 'on' : ''} disabled={!!round || a.running} onClick={() => { setDiff(k); setEnd(null); }}>{k[0].toUpperCase() + k.slice(1)}</button>
          ))}</div>
          <p className="mut small" style={{ margin: '6px 0 0' }}>{DIFFS[d][1]} trap{DIFFS[d][1] > 1 ? 's' : ''} behind {doors} doors per floor. Top floor pays {x(mult(LEVELS, d))}.</p>
        </div>
        {auto && <div><label htmlFor="tw-floors">Floors to climb, then cash out</label>
          <input id="tw-floors" type="range" className="mines-range" min={1} max={LEVELS} value={floors} disabled={a.running} onChange={e => setFloors(+e.target.value)}
            style={{ '--p': `${((floors - 1) / (LEVELS - 1)) * 100}%` } as React.CSSProperties} aria-valuetext={`${floors} floors`} />
          <p className="mut small" style={{ margin: 0 }}>{floors} floor{floors > 1 ? 's' : ''}, pays {x(mult(floors, d))}</p></div>}
        {round && !a.running
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy || !round.level}>
              {round.level ? `Cash out ${fmt(Math.floor(round.wager * Math.round(round.multiplier * 100) / 100))}` : 'Pick a door'}
            </button>
          : <BetButton a={a} b={b} busy={b.busy || !!round} label="Start climb" once={auto ? autoOnce : async u => { await start(u); return null; }} />}
        {!auto && <button className="rv-btn ghost" type="button" onClick={() => pick(Math.floor(Math.random() * doors))} disabled={!round || b.busy}>Random pick</button>}
        <ProfitField wager={round?.wager ?? b.units} multiplier={round?.multiplier ?? 1} />
        {round && round.level < LEVELS && <p className="small mut" style={{ margin: 0 }}>Next floor pays {x(round.next)}</p>}
        <Err text={b.err} />
        <Proof nonce={nonce} />
      </div>

      <div className="stage towers-stage" style={{ '--h': picks.length / LEVELS } as React.CSSProperties}>
        <div className="tw-castle" style={{ '--doors': doors } as React.CSSProperties}>
          <img className="tw-roof" src="/games/3d/roof.webp" alt="" />
          <div className="tower">
            {Array.from({ length: LEVELS }, (_, k) => LEVELS - 1 - k).map(level => {
              const active = !!round && !a.running && level === picks.length;
              return (
                <div key={level} className={`floor ${active ? 'active' : ''} ${level < picks.length ? 'cleared' : ''}`}>
                  <span className="m"><b>{x(mult(level + 1, d))}</b></span>
                  {Array.from({ length: doors }, (_, col) => {
                    const picked = picks[level] === col;
                    const bomb = !!end?.bombs[level]?.includes(col);
                    const opened = picked || bomb;
                    const cls = picked && !bomb ? 'gem' : bomb ? (picked ? 'mine boom' : 'mine') : end ? 'dim' : '';
                    return (
                      <button key={col} className={`tile door ${opened ? 'opened' : ''} ${cls}`} disabled={!active || b.busy} onClick={() => pick(col)}
                        aria-label={`Floor ${level + 1}, door ${col + 1}${picked && !bomb ? ', safe' : bomb ? ', trap' : ''}`}>
                        <i className="shutter" aria-hidden="true" />
                        {opened && <span className="loot">{bomb ? <Skull /> : <Chest />}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
          {/* the Rival bot climbs beside the tower: one floor per safe door, cheers on a cash-out, cries on a trap */}
          <span className="tw-climber" style={{ '--f': Math.min(picks.length, LEVELS - 1) } as React.CSSProperties}>
            <img key={`${picks.length}-${end ? (end.payout ? 'w' : 'l') : ''}`} src={end ? (end.payout ? '/games/3d/bot-happy.webp' : '/games/3d/bot-sad.webp') : '/games/3d/bot.webp'} alt="" />
          </span>
        </div>
      </div>
    </div>
  );
}

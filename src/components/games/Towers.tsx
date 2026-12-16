'use client';
import { useEffect, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField, WinCard } from './kit';
import { Gem, Mine } from './icons';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

const LEVELS = 8;
const DIFFS = [[4, 'Easy'], [3, 'Medium'], [2, 'Hard']] as const;
const mult = (l: number, doors: number) => Math.floor(0.99 * (doors / (doors - 1)) ** l * 100 + 1e-9) / 100;
type Round = { wager: number; doors: number; level: number; picks: number[]; multiplier: number; next: number };
type Res = Partial<Round> & { done: boolean; bombs?: number[]; payout?: number; balance?: number; nonce?: number };

export default function Towers() {
  const b = useBet();
  const [doorsPick, setDoorsPick] = useState(4);
  const [round, setRound] = useState<Round | null>(null);
  const [end, setEnd] = useState<{ bombs: number[]; picks: number[]; payout: number; multiplier: number } | null>(null);
  const [nonce, setNonce] = useState<number>();

  useEffect(() => { api<{ round: Round | null }>('/api/play?game=towers').then(r => r.round && setRound(r.round)).catch(() => {}); }, []);

  function apply(r: Res, picks: number[]) {
    if (r.balance !== undefined) b.wallet.setBalance(r.balance); // only start and finish carry a balance
    if (r.nonce !== undefined) setNonce(r.nonce);
    if (r.done) { setEnd({ bombs: r.bombs ?? [], picks, payout: r.payout ?? 0, multiplier: r.multiplier ?? 0 }); setRound(null); r.payout ? (sfx.win(), showWin('towers', r.multiplier ?? 0, r.payout)) : sfx.boom(); }
    else setRound(r as Round);
  }
  async function start() {
    sfx.click();
    const r = await b.send<Res>({ game: 'towers', action: 'start', wager: b.units, doors: doorsPick });
    if (r) { setEnd(null); apply(r, []); }
  }
  async function pick(col: number) {
    const picks = [...(round?.picks ?? []), col];
    const r = await b.send<Res>({ game: 'towers', action: 'pick', col });
    if (!r) return;
    if (!r.done || r.payout) sfx.gem();
    apply(r, picks);
  }
  async function cashout() {
    const r = await b.send<Res>({ game: 'towers', action: 'cashout' });
    if (r) apply(r, round?.picks ?? []);
  }

  const picks = round?.picks ?? end?.picks ?? [];
  const doors = round?.doors ?? doorsPick;
  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!round || b.busy} />
        <div>
          <label>Difficulty</label>
          <div className="seg">{DIFFS.map(([d, l]) => (
            <button key={d} type="button" className={doors === d ? 'on' : ''} disabled={!!round} onClick={() => { setDoorsPick(d); setEnd(null); }}>{l}</button>
          ))}</div>
        </div>
        <p className="mut small">{doors} doors per floor, one trap. Each floor cleared multiplies your bet by {x(mult(1, doors) / 0.99)} before the 1% edge.</p>
        {round
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy || !round.level}>
              {round.level ? `Cash out ${fmt(Math.floor(round.wager * Math.round(round.multiplier * 100) / 100))}` : 'Pick a door'}
            </button>
          : <button className="rv-btn big-btn" onClick={start} disabled={b.busy}>Start climb</button>}
        <button className="rv-btn ghost" type="button" onClick={() => pick(Math.floor(Math.random() * doors))} disabled={!round || b.busy}>Random pick</button>
        <ProfitField wager={round?.wager ?? b.units} multiplier={round?.multiplier ?? 1} />
        {round && round.level < LEVELS && <p className="small mut" style={{ margin: 0 }}>Next floor pays {x(round.next)}</p>}
        <Err text={b.err} />
        {end && <p className={`result-note ${end.payout ? 'win-text' : 'lose-text'}`}>{end.payout ? `Banked ${fmt(end.payout)}` : 'Trapped. Every trap is shown.'}</p>}
        <Proof nonce={nonce} />
      </div>
      <div className="stage">
        {end && end.payout > 0 && <WinCard multiplier={end.multiplier} payout={end.payout} />}
        <div className="tower">
          {Array.from({ length: LEVELS }, (_, k) => LEVELS - 1 - k).map(level => {
            const active = !!round && level === picks.length;
            return (
              <div key={level} className={`floor ${active ? 'active' : ''}`} style={{ gridTemplateColumns: `64px repeat(${doors}, minmax(0, 1fr))` }}>
                <span className="m">{x(mult(level + 1, doors))}</span>
                {Array.from({ length: doors }, (_, col) => {
                  const picked = picks[level] === col;
                  const bomb = end?.bombs[level] === col;
                  const cls = picked && !bomb ? 'gem' : bomb ? 'mine' : '';
                  return (
                    <button key={col} className={`tile ${cls}`} disabled={!active || b.busy} onClick={() => pick(col)}
                      aria-label={`Floor ${level + 1}, door ${col + 1}`}>
                      {picked && !bomb ? <Gem /> : bomb ? <Mine /> : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

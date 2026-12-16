'use client';
import { useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Stat, Proof, Err, Recent, useInstant } from './kit';
import { x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Res = { roll: number; win: boolean; payout: number; multiplier: number; balance: number; nonce: number };

export default function Dice() {
  const b = useBet();
  const a = useAuto();
  const instant = useInstant();
  const [target, setTarget] = useState(50.5);
  const [under, setUnder] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [settled, setSettled] = useState(true);
  const [recent, setRecent] = useState<{ id: number; v: string; win: boolean }[]>([]);
  const chance = under ? target : 100 - target;
  const mult = Math.floor((99 / chance) * 100 + 1e-9) / 100;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  // Every field moves the same target; win chance is kept within 2–99% (the server's range).
  const setChance = (c: number) => { if (!Number.isFinite(c)) return; const k = r2(Math.min(99, Math.max(2, c))); setTarget(under ? k : r2(100 - k)); };
  const flip = () => { setUnder(u => !u); setTarget(t => r2(100 - t)); };

  async function roll(units = b.units) {
    sfx.rattle();
    const r = await b.send<Res>({ game: 'dice', wager: units, target, under });
    if (!r) return null;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setRes(r);
    setSettled(false);
    const settle = () => { b.wallet.release(r.payout); setSettled(true); setRecent(l => [{ id: r.nonce, v: r.roll.toFixed(2), win: r.win }, ...l].slice(0, 10)); r.win ? (sfx.win(), showWin('dice', r.multiplier, r.payout)) : sfx.lose(); };
    if (instant[0]) settle(); else setTimeout(settle, 450);
    return { wager: units, payout: r.payout };
  }

  return (
    <div className="game">
      <div className="controls">
        <AutoFields a={a} />
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={b.busy || a.running} />
        <div className="stats">
          <Stat label="Multiplier" value={x(mult)} />
          <Stat label="Win chance" value={`${chance.toFixed(2)}%`} />
        </div>
        <BetButton a={a} b={b} busy={b.busy || !settled} label="Roll" once={roll} instant={instant} />
        <Err text={b.err} />
        <Proof nonce={res?.nonce} />
      </div>
      <div className="stage">
        <Recent items={recent} />
        <div className="dice">
          {/* a die rendered in Blender tumbling over 12 frames, once per roll */}
          <span key={res?.nonce ?? 'idle'} className={`dice-die ${res && !settled ? 'rolling' : ''}`} aria-hidden="true" />
          <div className={`dice-num ${res && settled ? (res.win ? 'win-text' : 'lose-text') : ''}`}>{res ? res.roll.toFixed(2) : '50.00'}</div>
          <div>
            <div className="track">
              <div className={`win-zone ${under ? 'under' : ''}`} style={under ? { left: 0, right: `${100 - target}%` } : { left: `${target}%` }} />
              <input className="track-range" type="range" aria-label={`Roll ${under ? 'under' : 'over'}`} min={under ? 2 : 1} max={under ? 99 : 98} step={0.01} value={target} disabled={a.running}
                onChange={e => setTarget(r2(+e.target.value))} />
              {res && <div className="marker" style={{ left: `${res.roll}%` }}>{res.roll.toFixed(2)}</div>}
            </div>
            <div className="track-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
          </div>
          {/* Stake-style fields: type any one of them, the other two follow (applied on blur or Enter) */}
          <div className="dice-fields">
            <label>Multiplier<input key={`m${mult}`} defaultValue={mult.toFixed(4)} inputMode="decimal" disabled={a.running}
              onBlur={e => setChance(99 / parseFloat(e.target.value))} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label>
            <label>Roll {under ? 'under' : 'over'}<button type="button" className="flip" onClick={flip} disabled={a.running} title="Switch over / under">{target.toFixed(2)} <span aria-hidden="true">⇄</span></button></label>
            <label>Win chance<input key={`c${chance}`} defaultValue={chance.toFixed(4)} inputMode="decimal" disabled={a.running}
              onBlur={e => setChance(parseFloat(e.target.value))} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label>
          </div>
          <p className="result-note mut">{res && settled ? (res.win ? `Won ${x(mult)}` : 'Under the line. Go again.') : `Roll ${under ? 'under' : 'over'} ${target.toFixed(2)} to win. Purple is the winning zone.`}</p>
        </div>
      </div>
    </div>
  );
}

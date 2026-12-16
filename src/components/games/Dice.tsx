'use client';
import { useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Stat, Proof, Err } from './kit';
import { x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Res = { roll: number; win: boolean; payout: number; multiplier: number; balance: number; nonce: number };

export default function Dice() {
  const b = useBet();
  const a = useAuto();
  const [target, setTarget] = useState(50);
  const [res, setRes] = useState<Res | null>(null);
  const [settled, setSettled] = useState(true);
  const mult = Math.floor((99 / (100 - target)) * 100 + 1e-9) / 100;

  async function roll(units = b.units) {
    sfx.click();
    const r = await b.send<Res>({ game: 'dice', wager: units, target });
    if (!r) return null;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setRes(r);
    setSettled(false);
    setTimeout(() => { b.wallet.release(r.payout); setSettled(true); r.win ? (sfx.win(), showWin('dice', r.multiplier, r.payout)) : sfx.lose(); }, 450);
    return { wager: units, payout: r.payout };
  }

  return (
    <div className="game">
      <div className="controls">
        <AutoFields a={a} />
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={b.busy || a.running} />
        <div>
          <label htmlFor="target">Roll over {target.toFixed(2)}</label>
          <input id="target" type="range" min={2} max={98} step={1} value={target} disabled={a.running} onChange={e => setTarget(+e.target.value)} />
        </div>
        <div className="stats">
          <Stat label="Multiplier" value={x(mult)} />
          <Stat label="Win chance" value={`${(100 - target).toFixed(2)}%`} />
        </div>
        <BetButton a={a} b={b} busy={b.busy} label="Roll" once={roll} />
        <Err text={b.err} />
        <Proof nonce={res?.nonce} />
      </div>
      <div className="stage">
        <div className="dice">
          <div className={`dice-num ${res && settled ? (res.win ? 'win-text' : 'lose-text') : ''}`}>{res ? res.roll.toFixed(2) : '50.00'}</div>
          <div>
            <div className="track">
              <div className="win-zone" style={{ left: `${target}%` }} />
              {res && <div className="marker" style={{ left: `${res.roll}%` }}>{res.roll.toFixed(2)}</div>}
            </div>
            <div className="track-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
          </div>
          <p className="result-note mut">{res && settled ? (res.win ? `Won ${x(mult)}` : 'Under the line. Go again.') : 'Purple is the winning zone.'}</p>
        </div>
      </div>
    </div>
  );
}

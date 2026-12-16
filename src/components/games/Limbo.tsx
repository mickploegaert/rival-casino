'use client';
import { useEffect, useRef, useState } from 'react';
import { Rocket } from './crash/Rocket';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Stat, Proof, Err, Recent, useInstant } from './kit';
import { x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Res = { result: number; win: boolean; payout: number; multiplier: number; balance: number; nonce: number };

export default function Limbo() {
  const b = useBet();
  const a = useAuto();
  const instant = useInstant();
  const [target, setTarget] = useState('2.00');
  const [shown, setShown] = useState(1);
  const [res, setRes] = useState<Res | null>(null);
  const [settled, setSettled] = useState(true);
  const [recent, setRecent] = useState<{ id: number; v: string; win: boolean }[]>([]);
  const raf = useRef(0);
  const fin = useRef<() => void>(() => {});
  useEffect(() => () => fin.current(), []); // leaving mid-count still pays out on screen
  const t = Math.max(1.01, parseFloat(target) || 1.01);

  async function go(units = b.units) {
    sfx.whoosh(0.6);
    const r = await b.send<Res>({ game: 'limbo', wager: units, target: t });
    if (!r) return null;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setRes(r);
    setSettled(false);
    const t0 = performance.now();
    cancelAnimationFrame(raf.current);
    fin.current(); // a bet still counting up (auto mode) settles first, so its payout is never left on hold
    let done = false;
    const finish = () => { if (done) return; done = true; setShown(r.result); setSettled(true); setRecent(l => [{ id: r.nonce, v: x(r.result), win: r.win }, ...l].slice(0, 10)); b.wallet.release(r.payout); r.win ? (sfx.win(), showWin('limbo', r.multiplier, r.payout)) : sfx.lose(); };
    fin.current = finish;
    const step = (now: number) => {
      const p = instant[0] ? 1 : Math.min(1, (now - t0) / 500);
      setShown(r.result ** (1 - (1 - p) ** 3)); // ease out, counting up multiplicatively
      if (p < 1) raf.current = requestAnimationFrame(step);
      else finish();
    };
    raf.current = requestAnimationFrame(step);
    return { wager: units, payout: r.payout };
  }

  return (
    <div className="game">
      <div className="controls">
        <AutoFields a={a} />
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={b.busy || a.running} />
        <div>
          <label htmlFor="limbo-target">Target multiplier</label>
          <input id="limbo-target" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value.replace(/[^0-9.]/g, ''))}
            onBlur={() => setTarget(t.toFixed(2))} />
        </div>
        <div className="stats">
          <Stat label="Win chance" value={`${(99 / t).toFixed(2)}%`} />
          <Stat label="Payout on win" value={x(t)} />
        </div>
        <BetButton a={a} b={b} busy={b.busy || !settled} label="Bet" once={go} instant={instant} />
        <Err text={b.err} />
        <Proof nonce={res?.nonce} />
      </div>
      <div className={`stage limbo-stage ${res && settled ? (res.win ? 'won' : 'fell') : ''}`} style={{ '--lift': Math.min(1, Math.log(Math.max(1, shown)) / Math.log(100)) } as React.CSSProperties}>
        <Recent items={recent} />
        <div className="limbo-sky" aria-hidden="true"><span className="limbo-rocket"><Rocket /></span></div>
        <div style={{ textAlign: 'center', position: 'relative', zIndex: 2 }}>
          <div className={`giant ${res && settled ? (res.win ? 'win-text' : 'lose-text') : ''}`}>{x(shown)}</div>
          <p className="result-note mut">{res && settled ? (res.win ? `Cleared ${x(t)}` : `Fell short of ${x(t)}`) : `Target ${x(t)}`}</p>
        </div>
      </div>
    </div>
  );
}

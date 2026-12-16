'use client';
import { useRef, useState } from 'react';
import { useBet, WagerInput, Stat, Proof, Err } from './kit';
import { x } from '@/lib/client';
import { sfx } from '@/lib/sound';

type Res = { you: number; rival: number; multiplier: number; payout: number; balance: number; nonce: number };

export default function Duel() {
  const b = useBet();
  const [res, setRes] = useState<Res | null>(null);
  const [shown, setShown] = useState<[number, number]>([0, 0]);
  const [settled, setSettled] = useState(true);
  const raf = useRef(0);

  async function fight() {
    sfx.click();
    const r = await b.send<Res>({ game: 'duel', wager: b.units });
    if (!r) return;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setRes(r);
    setSettled(false);
    const t0 = performance.now();
    let lastTick = 0;
    cancelAnimationFrame(raf.current);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 900);
      const e = 1 - (1 - p) ** 3;
      setShown([r.you * e, r.rival * e]);
      if (now - lastTick > 70) { sfx.tick(); lastTick = now; }
      if (p < 1) raf.current = requestAnimationFrame(step);
      else { setSettled(true); b.wallet.release(r.payout); r.multiplier > 1 ? sfx.win() : r.multiplier === 1 ? sfx.click() : sfx.lose(); }
    };
    raf.current = requestAnimationFrame(step);
  }

  const youLead = settled && res && res.you > res.rival;
  const rivalLead = settled && res && res.rival > res.you;
  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={b.busy} />
        <div className="stats"><Stat label="Win pays" value={x(1.98)} /><Stat label="Tie" value="Stake back" /></div>
        <button className="rv-btn big-btn" onClick={fight} disabled={b.busy || !settled}>Challenge the rival</button>
        <Err text={b.err} />
        <p className="mut small">You and the rival each roll 0–100 from the same committed seeds. Higher roll wins. Player-versus-player duels come next.</p>
        <Proof nonce={res?.nonce} />
      </div>
      <div className="stage">
        <div style={{ display: 'grid', gap: 24, justifyItems: 'center', width: '100%' }}>
          <div className="duel">
            <div className={`fighter ${youLead ? 'lead' : ''}`}><div className="giant">{shown[0].toFixed(2)}</div><p>You</p></div>
            <span className="vs">VS</span>
            <div className={`fighter ${rivalLead ? 'lead' : ''}`}><div className="giant">{shown[1].toFixed(2)}</div><p>Rival</p></div>
          </div>
          <p className={`result-note ${youLead ? 'win-text' : rivalLead ? 'lose-text' : 'mut'}`}>
            {res && settled ? (youLead ? 'You take it. 1.98×' : rivalLead ? 'The rival wins this one.' : 'Dead heat. Stake returned.') : 'Who rolls higher?'}
          </p>
        </div>
      </div>
    </div>
  );
}

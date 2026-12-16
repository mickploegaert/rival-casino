'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err } from './kit';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';

const RATE = 0.1; // must match CRASH_RATE in src/games/fair.ts
const at = (ms: number) => Math.exp((RATE * ms) / 1000);
type Status = { done: boolean; elapsed?: number; payout?: number; multiplier?: number; point?: number; balance?: number; nonce?: number };

export default function Crash() {
  const b = useBet();
  const [auto, setAuto] = useState('');
  const [phase, setPhase] = useState<'idle' | 'running' | 'won' | 'lost'>('idle');
  const [m, setM] = useState(1);
  const [end, setEnd] = useState<Status | null>(null);
  const [past, setPast] = useState<number[]>([]);
  const t0 = useRef(0);
  const raf = useRef(0);
  const poll = useRef<ReturnType<typeof setInterval>>(undefined);

  function run(elapsed: number) {
    t0.current = performance.now() - elapsed;
    setPhase('running');
    setEnd(null);
    const tick = () => { setM(at(performance.now() - t0.current)); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    clearInterval(poll.current);
    poll.current = setInterval(() => api<Status>('/api/play', { game: 'crash', action: 'status' }).then(s => s.done && finish(s)).catch(() => {}), 400);
  }

  function finish(s: Status) {
    cancelAnimationFrame(raf.current);
    clearInterval(poll.current);
    if (s.balance !== undefined) b.wallet.setBalance(s.balance);
    const won = (s.payout ?? 0) > 0;
    setPhase(won ? 'won' : 'lost');
    setM(won ? s.multiplier! : s.point ?? 1);
    setEnd(s);
    if (s.point) setPast(p => [s.point!, ...p].slice(0, 12));
    won ? sfx.win() : sfx.lose();
  }

  useEffect(() => {
    api<{ round: Status | null }>('/api/play?game=crash').then(r => r.round && run(r.round.elapsed ?? 0)).catch(() => {});
    return () => { cancelAnimationFrame(raf.current); clearInterval(poll.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start() {
    sfx.click();
    const a = parseFloat(auto);
    const r = await b.send<Status>({ game: 'crash', action: 'start', wager: b.units, ...(a >= 1.01 ? { auto: a } : {}) });
    if (!r) return;
    b.wallet.setBalance(r.balance!);
    run(r.elapsed ?? 0);
  }

  async function cashout() {
    const r = await b.send<Status>({ game: 'crash', action: 'cashout' });
    if (r?.done) finish(r);
  }

  // Curve: time on x, multiplier on y; the axes grow with the round.
  const T = phase === 'idle' ? 0 : Math.log(m) / RATE;
  const maxT = Math.max(8, T * 1.15);
  const maxM = Math.max(2, m * 1.15);
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = (T * i) / 40;
    return `${(t / maxT) * 100},${100 - ((Math.exp(RATE * t) - 1) / (maxM - 1)) * 100}`;
  });
  const color = phase === 'lost' ? '#ff6b73' : '#9565FF';

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={phase === 'running'} />
        <div>
          <label htmlFor="auto">Auto cash-out (optional)</label>
          <input id="auto" inputMode="decimal" placeholder="e.g. 2.00" value={auto} disabled={phase === 'running'}
            onChange={e => setAuto(e.target.value.replace(/[^0-9.]/g, ''))} />
        </div>
        {phase === 'running'
          ? <button className="rv-btn big-btn" onClick={cashout} disabled={b.busy}>Cash out {fmt(Math.floor(b.units * Math.floor(m * 100) / 100))}</button>
          : <button className="rv-btn big-btn" onClick={start} disabled={b.busy}>Start round</button>}
        <Err text={b.err} />
        <p className="mut small">The curve climbs until a crash point fixed by your seeds. Cash out before it breaks.</p>
        <Proof nonce={end?.nonce} />
      </div>
      <div className="stage crash">
        <div className="history-pills">{past.map((p, i) => <span key={i} className={p >= 2 ? 'hi' : ''}>{x(p)}</span>)}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {phase !== 'idle' && <>
            <polygon points={`0,100 ${pts.join(' ')} ${pts[40].split(',')[0]},100`} fill={color} opacity=".12" />
            <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </>}
        </svg>
        <div style={{ textAlign: 'center' }}>
          <div className={`giant ${phase === 'won' ? 'win-text' : phase === 'lost' ? 'lose-text' : ''}`}>{x(m)}</div>
          <p className="result-note mut">
            {phase === 'won' ? `Cashed out at ${x(end!.multiplier!)}${end?.point ? ` · crashed at ${x(end.point)}` : ''}` :
             phase === 'lost' ? `Crashed at ${x(m)}` : phase === 'running' ? 'Climbing…' : 'Ready when you are.'}
          </p>
        </div>
      </div>
    </div>
  );
}

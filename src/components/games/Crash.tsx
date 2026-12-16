'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useBet, WagerInput, Err } from './kit';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

const RATE = 0.1; // must match CRASH_RATE in src/games/fair.ts
const at = (ms: number) => Math.floor(Math.exp((RATE * ms) / 1000) * 100) / 100;
type Snap = {
  id: number; hash: string; phase: 'betting' | 'running' | 'crashed'; now: number; startsIn: number; elapsed: number;
  point?: number; seed?: string; bets: { name: string; wager: number; cashedAt: number | null; payout: number | null }[]; history: { id: number; point: number }[];
};

export default function Crash() {
  const b = useBet();
  const [auto, setAuto] = useState('');
  const [snap, setSnap] = useState<Snap | null>(null);
  const [clock, setClock] = useState(0); // local time, for smooth animation between server updates
  const got = useRef({ at: 0, snap: null as Snap | null });
  const lastPhase = useRef('');

  useEffect(() => {
    const es = new EventSource('/api/crash/stream');
    es.onmessage = e => {
      const s = JSON.parse(e.data) as Snap;
      got.current = { at: performance.now(), snap: s };
      if (lastPhase.current === 'running' && s.phase === 'crashed') sfx.lose();
      lastPhase.current = s.phase;
      setSnap(s);
    };
    let raf = requestAnimationFrame(function loop() { setClock(performance.now()); raf = requestAnimationFrame(loop); });
    return () => { es.close(); cancelAnimationFrame(raf); };
  }, []);

  const me = b.wallet.me;
  const mine = snap?.bets.find(p => p.name === me?.name);
  const since = clock - got.current.at;
  const elapsed = snap?.phase === 'running' ? snap.elapsed + since : snap?.elapsed ?? 0;
  const m = snap?.phase === 'crashed' ? snap.point! : snap?.phase === 'running' ? at(elapsed) : 1;
  const startsIn = Math.max(0, (snap?.startsIn ?? 0) - since);

  async function place() {
    if (b.wallet.me === undefined) return;
    if (!b.wallet.me) return b.wallet.join();
    sfx.click();
    b.setErr('');
    try {
      const a = parseFloat(auto);
      const r = await api<{ balance: number }>('/api/crash', { action: 'bet', wager: b.units, ...(a >= 1.01 ? { auto: a } : {}) });
      b.wallet.setBalance(r.balance);
    } catch (e) { b.setErr((e as Error).message); }
  }
  async function cashout() {
    b.setErr('');
    try {
      const r = await api<{ balance: number; cashedAt: number }>('/api/crash', { action: 'cashout' });
      b.wallet.setBalance(r.balance);
      sfx.win();
      if (mine) showWin('crash', r.cashedAt, Math.floor(mine.wager * r.cashedAt));
    } catch (e) { b.setErr((e as Error).message); }
  }
  // Auto cash-outs and settled losses change the balance on the server: refresh when the round ends.
  useEffect(() => { if (snap?.phase === 'crashed' && mine) b.wallet.reload(); }, [snap?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Curve: time on x, multiplier on y; the axes grow with the round.
  const T = snap?.phase === 'betting' ? 0 : Math.log(m) / RATE;
  const maxT = Math.max(8, T * 1.15);
  const maxM = Math.max(2, m * 1.15);
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = (T * i) / 40;
    return `${(t / maxT) * 100},${100 - ((Math.exp(RATE * t) - 1) / (maxM - 1)) * 100}`;
  });
  const crashed = snap?.phase === 'crashed';
  const color = crashed ? '#ff6b73' : '#9565FF';
  const canCash = snap?.phase === 'running' && mine && mine.cashedAt === null && mine.payout === null;

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={!!mine && !crashed} />
        <div>
          <label htmlFor="auto">Auto cash-out (optional)</label>
          <input id="auto" inputMode="decimal" placeholder="e.g. 2.00" value={auto} disabled={!!mine && !crashed}
            onChange={e => setAuto(e.target.value.replace(/[^0-9.]/g, ''))} />
        </div>
        {canCash
          ? <button className="rv-btn big-btn" onClick={cashout}>Cash out {fmt(Math.floor(mine.wager * Math.round(m * 100) / 100))}</button>
          : mine && !crashed
            ? <button className="rv-btn big-btn ghost" disabled>{mine.cashedAt ? `Cashed out at ${x(mine.cashedAt)}` : 'Bet placed · waiting for take-off'}</button>
            : <button className="rv-btn big-btn" onClick={place} disabled={snap?.phase !== 'betting'}>
                {snap?.phase === 'betting' ? `Bet · starts in ${(startsIn / 1000).toFixed(1)}s` : 'Bet on the next round'}
              </button>}
        <Err text={b.err} />
        <p className="mut small">One round for everyone. Its seed hash is shown before bets close and the seed is revealed when it crashes.</p>
        <p className="proof">Round {snap?.id} · hash {snap?.hash.slice(0, 12)}… {crashed && snap?.seed && <>· seed {snap.seed.slice(0, 12)}… </>}· <Link href="/fairness">Verify</Link></p>
      </div>
      <div className="crash-wrap">
        <div className="stage crash">
          <div className="history-pills">{snap?.history.map(h => <span key={h.id} className={h.point >= 2 ? 'hi' : ''}>{x(h.point)}</span>)}</div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {snap?.phase !== 'betting' && <>
              <polygon points={`0,100 ${pts.join(' ')} ${pts[40].split(',')[0]},100`} fill={color} opacity=".12" />
              <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </>}
          </svg>
          <div style={{ textAlign: 'center' }}>
            {snap?.phase === 'betting'
              ? <><div className="giant" style={{ fontSize: 'clamp(40px,7vw,72px)' }}>{(startsIn / 1000).toFixed(1)}s</div><p className="result-note mut">Bets are open</p></>
              : <><div className={`giant ${crashed ? 'lose-text' : ''}`}>{x(m)}</div><p className="result-note mut">{crashed ? `Crashed at ${x(m)}` : 'Climbing…'}</p></>}
          </div>
          {snap?.phase === 'betting' && <div className="phase-bar" style={{ width: `${(startsIn / 7000) * 100}%` }} />}
        </div>
        <div className="players">
          <h3>Players <span className="mut">{snap?.bets.length ?? 0}</span></h3>
          {!snap?.bets.length && <p className="mut small">No bets yet this round.</p>}
          {snap?.bets.map(p => (
            <div key={p.name} className={`player ${p.cashedAt ? 'won' : crashed ? 'lost' : ''}`}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span className="mut">{p.cashedAt ? x(p.cashedAt) : crashed ? 'bust' : '—'}</span>
              <b className={p.cashedAt ? 'win-text' : ''}>{fmt(p.payout ?? p.wager)}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

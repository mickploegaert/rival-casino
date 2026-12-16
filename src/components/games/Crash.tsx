'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useBet, WagerInput, Err } from './kit';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';
import { Rocket, Boom } from './crash/Rocket';
import { Btc } from '../icons';
import { LevelBadge } from '../Level';
import { levelOf } from '@/lib/levels';

const RATE = 0.1; // must match CRASH_RATE in src/games/fair.ts
const at = (ms: number) => Math.floor(Math.exp((RATE * ms) / 1000) * 100) / 100;
type Snap = {
  id: number; hash: string; phase: 'betting' | 'running' | 'crashed'; now: number; startsIn: number; elapsed: number;
  point?: number; seed?: string; bets: { name: string; avatar: string | null; lvl: number; wager: number; cashedAt: number | null; payout: number | null }[]; history: { id: number; point: number }[];
};

export default function Crash() {
  const b = useBet();
  const [auto, setAuto] = useState('');
  const [snap, setSnap] = useState<Snap | null>(null);
  const [clock, setClock] = useState(0); // local time, for smooth animation between server updates
  const got = useRef({ at: 0, snap: null as Snap | null });
  const lastPhase = useRef('');
  const stage = useRef<HTMLDivElement>(null);
  const smooth = useRef({ id: 0, e: 0 }); // shown elapsed never runs backwards when a server update lands
  const puffs = useRef<{ id: number; x: number; y: number }[]>([]);

  useEffect(() => {
    const es = new EventSource('/api/crash/stream');
    es.onmessage = e => {
      const s = JSON.parse(e.data) as Snap;
      got.current = { at: performance.now(), snap: s };
      if (lastPhase.current === 'running' && s.phase === 'crashed') sfx.boom();
      if (lastPhase.current === 'betting' && s.phase === 'running') sfx.whoosh(1.2);
      lastPhase.current = s.phase;
      setSnap(s);
    };
    let raf = requestAnimationFrame(function loop() { setClock(performance.now()); raf = requestAnimationFrame(loop); });
    return () => { es.close(); cancelAnimationFrame(raf); };
  }, []);

  const me = b.wallet.me;
  const mine = snap?.bets.find(p => p.name === me?.name);
  const since = clock - got.current.at;
  let elapsed = snap?.phase === 'running' ? snap.elapsed + since : snap?.elapsed ?? 0;
  if (snap?.phase === 'running') {
    if (smooth.current.id === snap.id) elapsed = Math.max(elapsed, smooth.current.e);
    smooth.current = { id: snap.id, e: elapsed };
  }
  const m = snap?.phase === 'crashed' ? snap.point! : snap?.phase === 'running' ? at(elapsed) : 1;
  const startsIn = Math.max(0, (snap?.startsIn ?? 0) - since);

  async function place() {
    if (b.wallet.me === undefined) return;
    if (!b.wallet.me) return b.wallet.join();
    sfx.chip();
    b.setErr('');
    try {
      const a = parseFloat(auto);
      dispatchEvent(new Event('rival-clear'));
      const r = await api<{ balance: number }>('/api/crash', { action: 'bet', wager: b.units, ...(a >= 1.01 ? { auto: a } : {}) });
      b.wallet.setBalance(r.balance);
    } catch (e) { b.setErr((e as Error).message); }
  }
  async function cashout() {
    b.setErr('');
    try {
      const r = await api<{ balance: number; cashedAt: number }>('/api/crash', { action: 'cashout' });
      b.wallet.setBalance(r.balance);
      sfx.cashout();
      if (mine) showWin('crash', r.cashedAt, Math.floor(mine.wager * r.cashedAt));
    } catch (e) { b.setErr((e as Error).message); }
  }
  // Auto cash-outs and settled losses change the balance on the server: refresh when the round ends.
  useEffect(() => { if (snap?.phase === 'crashed' && mine) b.wallet.reload(); }, [snap?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Curve: time on x, multiplier on y; the axes grow with the round.
  const T = snap?.phase === 'betting' ? 0 : Math.log(m) / RATE;
  const maxT = Math.max(5, T * 1.25); // the head sits at 80% of the width, so the line always runs from the corner across the screen
  const maxM = Math.max(1.8, 1 + (m - 1) * 1.3);
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = (T * i) / 40;
    return `${(t / maxT) * 100},${100 - ((Math.exp(RATE * t) - 1) / (maxM - 1)) * 100}`;
  });
  const crashed = snap?.phase === 'crashed';
  // Rocket at the head of the curve, nose along its slope (measured in pixels, the chart is stretched).
  const px = (T / maxT) * 100, py = 100 - ((m - 1) / (maxM - 1)) * 100;
  const sw = stage.current?.clientWidth ?? 800, sh = stage.current?.clientHeight ?? 400;
  const slope = ((RATE * Math.exp(RATE * T)) / (maxM - 1)) * sh / (sw / maxT);
  const angle = snap?.phase === 'betting' ? -35 : -Math.atan(slope) * 180 / Math.PI;
  // smoke trail: a puff every few frames behind the rocket, each fades out in CSS
  if (snap?.phase === 'running' && clock - (puffs.current.at(-1)?.id ?? 0) > 70) puffs.current = [...puffs.current.filter(p => clock - p.id < 1400), { id: clock, x: px - (135 * Math.cos(angle * Math.PI / 180)) / Math.max(1, sw - 56) * 100, y: py - (135 * Math.sin(angle * Math.PI / 180)) / Math.max(1, sh - 64) * 100 }];
  if (snap?.phase !== 'running' && puffs.current.length && snap?.phase === 'betting') puffs.current = [];
  const spot = (c: number) => { const t = Math.log(c) / RATE; return { left: `${(t / maxT) * 100}%`, top: `${100 - ((c - 1) / (maxM - 1)) * 100}%` }; };
  const color = crashed ? '#ff6b73' : '#9565FF';
  // Axes as on Stake: a few round multipliers up the side and seconds along the bottom, rescaling as the round grows.
  const nice = (span: number, n: number) => [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find(v => span / v <= n) ?? 10000;
  const yStep = nice(maxM - 1, 4), xStep = nice(maxT, 5);
  const yTicks = Array.from({ length: Math.floor((maxM - 1) / yStep) }, (_, k) => 1 + (k + 1) * yStep);
  const xTicks = Array.from({ length: Math.floor(maxT / xStep) }, (_, k) => (k + 1) * xStep);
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
        <div className={`stage crash ${snap?.phase ?? ''}`} ref={stage}>
          <div className="history-pills">{snap?.history.map(h => <span key={h.id} className={h.point >= 10 ? 'mega' : h.point >= 2 ? 'hi' : ''}>{x(h.point)}</span>)}</div>
          {/* scenery that sinks away as the rocket climbs: 0 on the pad, 1 from 20× up */}
          <div className="crash-scene" aria-hidden="true" style={{ '--alt': Math.min(1, Math.log(m) / Math.log(20)) } as React.CSSProperties}>
            <img className="cs-planet" src="/games/3d/planet.webp" alt="" />
            <img className="cs-moon" src="/games/3d/moon.webp" alt="" />
            <i className="cs-horizon" />
          </div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {snap?.phase !== 'betting' && <>
              <polygon points={`0,100 ${pts.join(' ')} ${pts[40].split(',')[0]},100`} fill={color} opacity=".12" />
              <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </>}
          </svg>
          <div className="crash-axes" aria-hidden="true">
            {yTicks.map(v => <span key={`y${v}`} className="ax-y" style={{ top: `${100 - ((v - 1) / (maxM - 1)) * 100}%` }}>{v < 10 ? v.toFixed(1) : Math.round(v)}×</span>)}
            {xTicks.map(v => <span key={`x${v}`} className="ax-x" style={{ left: `${(v / maxT) * 100}%` }}>{v}s</span>)}
          </div>
          <div className="crash-sky" aria-hidden="true">
            {puffs.current.map(p => <i key={p.id} className="crash-puff" style={{ left: `${p.x}%`, top: `${p.y}%` }} />)}
            {snap?.bets.filter(p => p.cashedAt && p.cashedAt <= m).slice(-8).map(p => (
              <span key={p.name} className="crash-out" style={spot(p.cashedAt!)}>
                {p.avatar ? <img src={p.avatar} alt="" /> : <i>{p.name[0]?.toUpperCase()}</i>}<b>{p.name}</b><em>{x(p.cashedAt!)}</em>
              </span>
            ))}
            {crashed
              ? <span key={snap?.id} className="crash-head" style={{ left: `${px}%`, top: `${py}%` }}><Boom /></span>
              : <span className="crash-head" style={snap?.phase === 'betting' ? { left: '6%', top: '88%' } : { left: `${px}%`, top: `${py}%`, transform: `rotate(${angle}deg)` }}>
                  <span className="crash-rot" style={{ transform: `rotate(${snap?.phase === 'betting' ? -35 : 0}deg)` }}><Rocket /></span>
                </span>}
          </div>
          <div className="crash-readout">
            {snap?.phase === 'betting'
              ? <><div className="giant" style={{ fontSize: 'clamp(40px,7vw,72px)' }}>{(startsIn / 1000).toFixed(1)}s</div><p className="result-note mut">Bets are open</p></>
              : <><div className={`giant ${crashed ? 'lose-text' : ''}`}>{x(m)}</div><p className="result-note mut">{crashed ? `Crashed at ${x(m)}` : 'Climbing…'}</p></>}
          </div>
          {snap?.phase === 'betting' && <div className="phase-bar" style={{ width: `${(startsIn / 7000) * 100}%` }} />}
        </div>
        <div className="players">
          <h3>Players <span className="mut">{snap?.bets.length ?? 0}</span>{!!snap?.bets.length && <span className="players-total"><Btc size={13} />${fmt(snap.bets.reduce((t, p) => t + p.wager, 0))}</span>}</h3>
          {!snap?.bets.length && <div className="players-empty"><p className="mut small">Nobody is in this round yet.</p>
            {snap?.phase === 'betting' && !mine && <button type="button" className="rv-btn ghost" onClick={place}>Be the first to bet</button>}</div>}
          {snap?.bets.map(p => (
            <div key={p.name} className={`player ${p.cashedAt ? 'won' : crashed ? 'lost' : ''}`}>
              <span className="crash-name">{p.avatar ? <img src={p.avatar} alt="" /> : <i>{p.name[0]?.toUpperCase()}</i>}<LevelBadge level={levelOf(p.lvl).level} color={levelOf(p.lvl).color} /><span>{p.name}</span></span>
              <span className="mut">{p.cashedAt ? x(p.cashedAt) : crashed ? 'bust' : '—'}</span>
              <b className={p.cashedAt ? 'win-text' : ''}>${fmt(p.payout ?? p.wager)}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

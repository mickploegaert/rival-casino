'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField, WinCard, Recent } from './kit';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Run = { wager: number; leverage: number; up: boolean; target: number; tick: number; ticks: number; tickMs: number; path: number[]; multiplier: number };
type Res = Partial<Run> & { done: boolean; balance?: number; payout?: number; multiplier?: number; nonce?: number; bust?: boolean };

const LEVS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];

export default function BullRun() {
  const b = useBet();
  const [lev, setLev] = useState(10);
  const [target, setTarget] = useState('');
  const [run, setRun] = useState<Run | null>(null);
  const [end, setEnd] = useState<(Res & { path: number[] }) | null>(null);
  const [nonce, setNonce] = useState<number>();
  const [recent, setRecent] = useState<{ id: number; v: string; win: boolean }[]>([]);
  const runRef = useRef<Run | null>(null);
  runRef.current = run;

  function settle(r: Res) {
    const last = runRef.current;
    setRun(null);
    setEnd({ ...r, path: r.path ?? last?.path ?? [] });
    if (r.balance !== undefined) b.wallet.setBalance(r.balance);
    const m = r.multiplier ?? 0;
    setRecent(l => [{ id: Date.now(), v: r.bust ? 'Bust' : x(m), win: m > 1 }, ...l].slice(0, 8));
    if (r.bust) sfx.boom(); else if (m > 1) { sfx.win(); showWin('bullrun', m, r.payout ?? 0); } else sfx.lose();
  }
  const apply = (r: Res | null) => { if (!r) return; if (r.nonce !== undefined) setNonce(r.nonce); if (r.done) settle(r); else setRun(r as Run); };

  useEffect(() => { api<{ round: Run | null }>('/api/play?game=bullrun').then(r => r.round && setRun(r.round)).catch(() => {}); }, []);
  // While a bet is open, ask the server for the ticks that have happened (it never sends future ones).
  const open = !!run;
  useEffect(() => {
    if (!open) return;
    let stop = false;
    const id = setInterval(() => {
      api<Res>('/api/play', { game: 'bullrun', action: 'poll' }).then(r => { if (!stop) apply(r); }).catch(() => {});
    }, 250);
    return () => { stop = true; clearInterval(id); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function bet(up: boolean) {
    sfx.click();
    const t = parseFloat(target);
    const r = await b.send<Res>({ game: 'bullrun', action: 'start', wager: b.units, leverage: lev, dir: up ? 'up' : 'down', ...(t >= 1.01 ? { target: t } : {}) });
    if (r) { setEnd(null); if (r.balance !== undefined) b.wallet.setBalance(r.balance); apply(r); }
  }
  async function sell() { sfx.click(); apply(await b.send<Res>({ game: 'bullrun', action: 'cashout' })); }

  // Space sells an open bet.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !runRef.current || (e.target as HTMLElement).closest('input, textarea, select, button')) return;
      e.preventDefault(); sell();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = run ?? (end ? { ...end, leverage: end.leverage ?? lev, up: end.up ?? true, target: end.target ?? 0 } : null);
  const path = shown?.path ?? [1000];
  const p0 = path[0], last = path[path.length - 1];
  const L = shown?.leverage ?? lev, up = shown?.up ?? true;
  const bust = p0 * (1 - (up ? 1 : -1) / L);
  const move = (last / p0 - 1) * 100;
  const mult = run ? run.multiplier : end?.multiplier ?? 0.99;

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={open || b.busy} />
        <div>
          <div className="slider-head"><label htmlFor="lev">Leverage</label><b className="lev-val">{lev}×</b></div>
          <input id="lev" className="mines-range" type="range" min={0} max={LEVS.length - 1} step={1} value={LEVS.indexOf(lev)} disabled={open}
            onChange={e => setLev(LEVS[+e.target.value])} style={{ '--p': `${(LEVS.indexOf(lev) / (LEVS.length - 1)) * 100}%` } as React.CSSProperties} aria-valuetext={`${lev} times`} />
          <p className="small mut" style={{ margin: '6px 0 0' }}>Busts after a {(100 / lev).toFixed(lev >= 100 ? 2 : 1)}% move against you.</p>
        </div>
        <div><label htmlFor="bull-target">Auto sell at (optional)</label>
          <input id="bull-target" inputMode="decimal" placeholder="e.g. 2.00×" value={target} disabled={open} onChange={e => setTarget(e.target.value.replace(/[^0-9.]/g, ''))} /></div>
        {open
          ? <button className="rv-btn big-btn" onClick={sell} disabled={b.busy}>Sell {fmt(Math.floor(run!.wager * run!.multiplier))}</button>
          : <div className="bull-bets">
              <button className="rv-btn big-btn bull-up" onClick={() => bet(true)} disabled={b.busy}>▲ Up</button>
              <button className="rv-btn big-btn bull-down" onClick={() => bet(false)} disabled={b.busy}>▼ Down</button>
            </div>}
        <ProfitField wager={run?.wager ?? b.units} multiplier={run ? run.multiplier : 1} />
        <Err text={b.err} />
        {end && <p className={`result-note ${(end.multiplier ?? 0) > 1 ? 'win-text' : 'lose-text'}`}>{end.bust ? 'Liquidated. The move went the other way.' : `Sold at ${x(end.multiplier ?? 0)}`}</p>}
        <Proof nonce={nonce} />
      </div>

      <div className={`stage bull-stage ${end?.bust ? 'bust' : ''}`}>
        <Recent items={recent} />
        <div className="bull-head">
          <span className="bull-price">{last.toFixed(2)}</span>
          <span className={`bull-move ${move >= 0 ? 'up' : 'down'}`}>{move >= 0 ? '▲' : '▼'} {Math.abs(move).toFixed(2)}%</span>
          {shown && <span className={`bull-pos ${up ? 'up' : 'down'}`}>{up ? 'Long' : 'Short'} {L}× · {x(mult)}</span>}
          {run && <span className="bull-clock">{Math.max(0, Math.ceil(((run.ticks - run.tick) * run.tickMs) / 1000))}s</span>}
        </div>
        <Chart path={path} ticks={shown && 'ticks' in shown && shown.ticks ? shown.ticks : 120} entry={p0} bust={shown ? bust : 0} up={up} target={shown?.target ? p0 * (1 + (up ? 1 : -1) * (shown.target / 0.99 - 1) / L) : 0} />
        {end && !end.bust && (end.multiplier ?? 0) > 1 && <WinCard key={nonce} multiplier={end.multiplier ?? 0} payout={end.payout ?? 0} />}
        {end?.bust && <div className="bull-liq" key={nonce}>Liquidated</div>}
      </div>
    </div>
  );
}

/** The price line: entry (dashed), bust level (red) and the auto sell level (green), scaled to fit. */
function Chart({ path, ticks, entry, bust, up, target }: { path: number[]; ticks: number; entry: number; bust: number; up: boolean; target: number }) {
  const W = 800, H = 380, pad = 24;
  const vals = [...path, entry, ...(bust && Math.abs(bust / entry - 1) < 0.08 ? [bust] : []), ...(target && Math.abs(target / entry - 1) < 0.08 ? [target] : [])];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = Math.max(hi - lo, entry * 0.004);
  lo -= span * 0.15; hi += span * 0.15;
  const X = (i: number) => (i / ticks) * (W - pad * 2) + pad;
  const Y = (p: number) => H - pad - ((p - lo) / (hi - lo)) * (H - pad * 2);
  const line = path.map((p, i) => `${X(i).toFixed(1)},${Y(p).toFixed(1)}`).join(' ');
  const last = path[path.length - 1];
  const green = up ? last >= entry : last <= entry;
  const inView = (p: number) => p > lo && p < hi;
  return (
    <svg className={`bull-chart ${green ? 'good' : 'bad'}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Price ${last.toFixed(2)}`}>
      <defs><linearGradient id="bull-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75].map(f => <line key={f} x1={pad} x2={W - pad} y1={pad + f * (H - pad * 2)} y2={pad + f * (H - pad * 2)} className="bull-grid" />)}
      <line x1={pad} x2={W - pad} y1={Y(entry)} y2={Y(entry)} className="bull-entry" />
      {bust > 0 && inView(bust) && <><line x1={pad} x2={W - pad} y1={Y(bust)} y2={Y(bust)} className="bull-bustline" /><text x={W - pad} y={Y(bust) - 6} className="bull-label bad" textAnchor="end">Bust {bust.toFixed(2)}</text></>}
      {target > 0 && inView(target) && <><line x1={pad} x2={W - pad} y1={Y(target)} y2={Y(target)} className="bull-targetline" /><text x={W - pad} y={Y(target) - 6} className="bull-label good" textAnchor="end">Auto sell</text></>}
      {path.length > 1 && <polygon points={`${X(0)},${H - pad} ${line} ${X(path.length - 1)},${H - pad}`} fill="url(#bull-fill)" />}
      <polyline points={line} className="bull-line" />
      <circle cx={X(path.length - 1)} cy={Y(last)} r="6" className="bull-dot" />
    </svg>
  );
}

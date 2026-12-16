'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField, WinCard, Recent } from './kit';
import { Market, type Pt, type Pos } from './bullrun/Market';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Run = { wager: number; leverage: number; up: boolean; target: number; tick: number; ticks: number; tickMs: number; path: number[]; multiplier: number };
type Res = Partial<Run> & { done: boolean; balance?: number; payout?: number; multiplier?: number; nonce?: number; bust?: boolean };

const LEVS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];
const TICK = 250; // ms, as BULL_TICK_MS on the server
const step = (p: number) => p * (1 + (Math.random() * 2 - 1) * 0.005); // same size of move as a real round
const NEWS = {
  up: ['Elon tweets a picture of a bull. Nobody knows why.', 'Analysts: "Number go up." More at 11.', 'A pigeon in Wall Street lands on the buy button.', 'Your uncle just called it a "safe investment".', 'Intern accidentally buys everything.'],
  down: ['Fed chair sneezes during press conference.', 'Someone found out it is all play money.', 'Whale sells to buy a slightly bigger boat.', 'Analysts: "Number go down." Shocked faces all round.', 'A cat walked across the trading desk keyboard.'],
  flat: ['Market takes a nap. Do not wake it.', 'Traders stare at the screen. The screen stares back.', 'Rumour: the chart is just vibes.', 'Nothing happened. Stay tuned.'],
};

/** History so the chart is already full when the page opens (decorative between bets; each bet's path comes from the server). */
function history(): Pt[] {
  const now = Date.now(), out: Pt[] = [];
  let p = 1000 + Math.random() * 500;
  for (let i = 140; i >= 0; i--) { out.push({ t: now - i * TICK, p }); p = step(p); }
  return out;
}

export default function BullRun() {
  const b = useBet();
  const [lev, setLev] = useState(10);
  const [target, setTarget] = useState('');
  const [run, setRun] = useState<Run | null>(null);
  const [end, setEnd] = useState<Res | null>(null);
  const [nonce, setNonce] = useState<number>();
  const [recent, setRecent] = useState<{ id: number; v: string; win: boolean }[]>([]);
  const [price, setPrice] = useState<[number, number]>([0, 0]); // last, previous
  const [news, setNews] = useState<{ id: number; text: string; mood: 'up' | 'down' | 'flat' } | null>(null);
  const feed = useRef<Pt[]>([]);
  const pos = useRef<Pos | null>(null);
  const map = useRef<{ entryT: number; base: number; p0: number; seen: number } | null>(null);
  const runRef = useRef<Run | null>(null);
  runRef.current = run;
  const busyRef = useRef(false);
  busyRef.current = b.busy;

  const push = (q: Pt) => { const f = feed.current; f.push(q); if (f.length > 600) f.splice(0, f.length - 600); setPrice(([l]) => [q.p, l || q.p]); };

  /** Lays the server's ticks onto the live chart, starting from the price on screen when the bet opened. */
  function sync(r: Res, d: Res = r) {
    if (!r.path?.length) return;
    let m = map.current;
    if (!m) {
      const entryT = Date.now() - (r.tick ?? 0) * TICK;
      const f = feed.current;
      while (f.length > 1 && f[f.length - 1].t >= entryT) f.pop(); // idle ticks after the entry give way to the real ones
      m = map.current = { entryT, base: f[f.length - 1]?.p ?? 1000, p0: r.path[0], seen: 0 };
      f[f.length - 1].t = entryT - 1;
    }
    for (let i = m.seen; i < r.path.length; i++) push({ t: m.entryT + i * TICK, p: (m.base * r.path[i]) / m.p0 });
    m.seen = r.path.length;
    const L = d.leverage ?? lev, up = d.up ?? true, dir = up ? 1 : -1, tg = d.target ?? 0;
    pos.current = {
      entryT: m.entryT, entry: m.base, up, lev: L,
      bust: m.base * (1 - dir / L), target: tg ? m.base * (1 + (dir * (tg / 0.99 - 1)) / L) : 0,
      label: `${up ? 'Long' : 'Short'} ${L}× · ${r.bust ? 'Bust' : x(r.multiplier ?? 0)}`,
      endT: r.done ? m.entryT + (r.path.length - 1) * TICK : undefined,
    };
  }

  function settle(r: Res) {
    sync(r, { ...runRef.current, ...r });
    map.current = null;
    setRun(null);
    setEnd(r);
    if (r.balance !== undefined) b.wallet.setBalance(r.balance);
    const m = r.multiplier ?? 0;
    setRecent(l => [{ id: Date.now(), v: r.bust ? 'Bust' : x(m), win: m > 1 }, ...l].slice(0, 8));
    if (r.bust) sfx.boom(); else if (m > 1) { sfx.win(); showWin('bullrun', m, r.payout ?? 0); } else sfx.lose();
  }
  const apply = (r: Res | null) => { if (!r) return; if (r.nonce !== undefined) setNonce(r.nonce); if (r.done) settle(r); else { sync(r); setRun(r as Run); } };

  useEffect(() => {
    feed.current = history();
    const f = feed.current;
    setPrice([f[f.length - 1].p, f[f.length - 2].p]);
    api<{ round: Run | null }>('/api/play?game=bullrun').then(r => r.round && apply({ ...r.round, done: false })).catch(() => {});
    // between bets the market keeps moving on screen (decorative); during a bet only server ticks are drawn
    const idle = setInterval(() => { if (!map.current && !busyRef.current) push({ t: Date.now(), p: step(feed.current[feed.current.length - 1].p) }); }, TICK);
    return () => clearInterval(idle);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Funny headlines that react to the last two seconds (they never know what comes next).
  useEffect(() => {
    const id = setInterval(() => {
      const f = feed.current; if (f.length < 9) return;
      const mv = f[f.length - 1].p / f[f.length - 9].p - 1;
      const mood = mv > 0.004 ? 'up' : mv < -0.004 ? 'down' : 'flat';
      setNews({ id: Date.now(), mood, text: NEWS[mood][Math.floor(Math.random() * NEWS[mood].length)] });
    }, 6500);
    return () => clearInterval(id);
  }, []);

  // While a bet is open, ask the server for the ticks that have happened (it never sends future ones).
  const open = !!run;
  useEffect(() => {
    if (!open) return;
    let stop = false;
    const id = setInterval(() => { api<Res>('/api/play', { game: 'bullrun', action: 'poll' }).then(r => { if (!stop) apply(r); }).catch(() => {}); }, TICK);
    return () => { stop = true; clearInterval(id); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function bet(up: boolean) {
    sfx.click();
    const t = parseFloat(target);
    const r = await b.send<Res>({ game: 'bullrun', action: 'start', wager: b.units, leverage: lev, dir: up ? 'up' : 'down', ...(t >= 1.01 ? { target: t } : {}) });
    if (r) { setEnd(null); map.current = null; if (r.balance !== undefined) b.wallet.setBalance(r.balance); apply(r); }
  }
  async function sell() { sfx.click(); apply(await b.send<Res>({ game: 'bullrun', action: 'cashout' })); }

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !runRef.current || (e.target as HTMLElement).closest('input, textarea, select, button')) return;
      e.preventDefault(); sell();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [last, prev] = price;
  const rising = last >= prev;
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
        <div className="bull-head">
          <span className={`bull-price ${rising ? 'up' : 'down'}`}><i>{rising ? '↑' : '↓'}</i>{last.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          {run && <span className={`bull-pos ${run.up ? 'up' : 'down'}`}>{run.up ? 'Long' : 'Short'} {run.leverage}× · <b>{x(run.multiplier)}</b></span>}
          {run && <span className="bull-clock">{Math.max(0, Math.ceil(((run.ticks - run.tick) * run.tickMs) / 1000))}s</span>}
          <Recent items={recent} />
        </div>
        <div className="bull-board">
          <Market feed={feed} pos={pos} />
          {news && <p key={news.id} className={`bull-news ${news.mood}`}><b>BREAKING</b>{news.text}</p>}
          {end && !end.bust && (end.multiplier ?? 0) > 1 && <WinCard key={nonce} multiplier={end.multiplier ?? 0} payout={end.payout ?? 0} />}
          {end?.bust && <div className="bull-liq" key={nonce}>Liquidated</div>}
        </div>
      </div>
    </div>
  );
}

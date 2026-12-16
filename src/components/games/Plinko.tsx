'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Proof, Err } from './kit';
import { x, fmt } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin, noteResult } from '@/lib/winToast';
import { plinkoTable, PLINKO_RISKS, type Risk } from '@/games/plinko-table';

const W = 400, TOP = 26, HOP = 120;
type Res = { path: number[]; bucket: number; multiplier: number; payout: number; balance: number; nonce: number };
type Ball = { id: number; pts: [number, number][]; t0: number; res: Res };

/** Board geometry for `rows`: peg spacing shrinks so the board keeps its width. */
const geo = (rows: number) => { const S = (W - 40) / (rows + 2); return { S, H: TOP + rows * S + 40 }; };

/** Waypoints: the ball hits one peg per row, then lands in its bucket. */
function waypoints(path: number[]): [number, number][] {
  const rows = path.length, { S } = geo(rows);
  const pts: [number, number][] = [[W / 2, 0]];
  let rights = 0;
  for (let i = 0; i <= rows; i++) {
    pts.push([W / 2 + (rights - i / 2) * S, TOP + i * S - S * 0.3]);
    if (i < rows) rights += path[i];
  }
  return pts;
}

const bucketColor = (d: number) => `hsl(${Math.round(48 - 48 * d)} 100% ${Math.round(58 - 6 * d)}%)`;

export default function Plinko() {
  const b = useBet();
  const a = useAuto();
  const [rows, setRows] = useState<number>(8);
  const [risk, setRisk] = useState<Risk>('medium');
  const balls = useRef<Ball[]>([]); // in a ref: landing has side effects that must run once
  const [now, setNow] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [last, setLast] = useState<Res | null>(null);
  const raf = useRef(0);
  const id = useRef(0);
  const table = plinkoTable(rows, risk);
  const { S, H } = geo(rows);

  // Leaving mid-drop: stop drawing and show the payouts still in flight.
  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    for (const ball of balls.current) b.wallet.release(ball.res.payout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function tick(t: number) {
    const landed = balls.current.filter(ball => t - ball.t0 >= (ball.pts.length - 1) * HOP);
    balls.current = balls.current.filter(ball => !landed.includes(ball));
    for (const ball of landed) {
      b.wallet.release(ball.res.payout);
      setLit(ball.res.bucket);
      setLast(ball.res);
      sfx.bucket(ball.res.multiplier);
      showWin('plinko', ball.res.multiplier, ball.res.payout);
      noteResult('plinko', ball.res.multiplier, ball.res.multiplier >= 1);
    }
    setNow(t);
    raf.current = balls.current.length ? requestAnimationFrame(tick) : 0;
  }

  const [many, setMany] = useState(1);
  async function drop(units = b.units) {
    sfx.click();
    const r = await b.send<Res>({ game: 'plinko', wager: units, rows, risk });
    if (!r) return null;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    for (let i = 1; i <= r.path.length; i++) setTimeout(sfx.peg, i * HOP);
    balls.current.push({ id: id.current++, pts: waypoints(r.path), t0: performance.now(), res: r });
    if (!raf.current) raf.current = requestAnimationFrame(tick);
    return { wager: units, payout: r.payout };
  }

  /** Manual mode: drop 1, 5 or 10 balls in a row, each its own bet, a short gap apart. */
  async function dropMany() {
    let last = null;
    for (let k = 0; k < many; k++) { last = await drop(); if (!last) break; if (k < many - 1) await new Promise(res => setTimeout(res, 140)); }
    return last;
  }

  function pos(ball: Ball, back = 0): [number, number] {
    const p = Math.max(0, (now - back - ball.t0) / HOP);
    const i = Math.min(ball.pts.length - 2, Math.floor(p));
    const f = Math.min(1, p - i);
    const [x0, y0] = ball.pts[i], [x1, y1] = ball.pts[i + 1];
    return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * S * 0.3];
  }

  const inFlight = balls.current.length > 0;
  // Pegs the balls just struck (row-col keys), lit for a moment: waypoint k sits on the peg of row k-1.
  const hit = new Set<string>();
  for (const ball of balls.current) {
    const p = (now - ball.t0) / HOP;
    let rights = 0;
    for (let k = 1; k <= ball.res.path.length; k++) {
      if (p >= k - 1 && p - (k - 1) < 0.45) hit.add(`${k - 1}-${rights + 1}`);
      rights += ball.res.path[k - 1];
    }
  }
  return (
    <div className="game">
      <div className="controls">
        <AutoFields a={a} />
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={a.running} />
        <div>
          <label>Risk</label>
          <div className="seg">{PLINKO_RISKS.map(r => <button key={r} type="button" className={risk === r ? 'on' : ''} disabled={inFlight || a.running} onClick={() => setRisk(r)}>{r[0].toUpperCase() + r.slice(1)}</button>)}</div>
        </div>
        <div>
          <div className="slider-head"><label htmlFor="pl-rows">Number of rows</label><b className="lev-val">{rows}</b></div>
          <input id="pl-rows" className="mines-range" type="range" min={8} max={16} step={1} value={rows} disabled={inFlight || a.running} onChange={e => setRows(+e.target.value)}
            style={{ '--p': `${((rows - 8) / 8) * 100}%` } as React.CSSProperties} />
        </div>
        {a.mode === 'manual' && (
          <div><label>Balls per click</label>
            <div className="seg" role="group" aria-label="Balls per click">
              {[1, 5, 10].map(n => <button key={n} type="button" className={many === n ? 'on' : ''} aria-pressed={many === n} disabled={b.busy} onClick={() => setMany(n)}>{n}×</button>)}
            </div>
          </div>
        )}
        <BetButton a={a} b={b} busy={b.busy} label={a.mode === 'manual' && many > 1 ? `Drop ${many} balls · $${fmt(b.units * many)}` : 'Drop ball'} once={a.mode === 'manual' ? dropMany : drop} />
        <Err text={b.err} />
        {last && <p className={`result-note ${last.multiplier >= 1 ? 'win-text' : 'lose-text'}`}>Landed on {x(last.multiplier)}</p>}
        <Proof nonce={last?.nonce} />
      </div>
      <div className="stage plinko">
        <div className="pl-board">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Plinko board, ${rows} rows, ${risk} risk`}>
          <defs><radialGradient id="pl-glow"><stop offset="0" stopColor="#d9c8ff" stopOpacity=".55" /><stop offset="1" stopColor="#9565ff" stopOpacity="0" /></radialGradient></defs>
          {Array.from({ length: rows }, (_, i) => Array.from({ length: i + 3 }, (_, j) => (
            <circle key={`${i}-${j}`} className={hit.has(`${i}-${j}`) ? 'pl-peg hit' : 'pl-peg'} cx={W / 2 + (j - (i + 2) / 2) * S} cy={TOP + i * S} r={Math.max(2.2, S * 0.1)} />
          )))}
          {table.map((m, k) => {
            const cx = W / 2 + (k - rows / 2) * S;
            const fill = bucketColor(Math.abs(k - rows / 2) / (rows / 2)); // red at the edges to yellow in the middle, as on Duel and Stake
            return (
              <g key={`${rows}${risk}${k}-${lit === k ? last?.nonce : ''}`} className={lit === k ? 'pl-bucket hit' : 'pl-bucket'}>
                <rect x={cx - S * 0.46} y={TOP + rows * S - 4} width={S * 0.92} height={24} rx="5" fill={fill} />
                <text x={cx} y={TOP + rows * S + 12} textAnchor="middle" fontSize={rows > 12 ? 7 : 9} fontWeight="700" fill="#1a0b0b" fontFamily="Space Grotesk, sans-serif">{m}×</text>
              </g>
            );
          })}
          {balls.current.map(ball => {
            const r = Math.max(4, S * 0.18), [bx, by] = pos(ball);
            // light trail: the ball's own path a few frames back, fading and shrinking
            return (
              <g key={ball.id}>
                {[90, 70, 50, 32, 16].map((ms, k) => { const [tx, ty] = pos(ball, ms); return <circle key={ms} cx={tx} cy={ty} r={r * (0.45 + k * 0.1)} fill="#c4aeff" opacity={0.08 + k * 0.07} />; })}
                <circle cx={bx} cy={by} r={r * 1.9} fill="url(#pl-glow)" />
                <circle cx={bx} cy={by} r={r} fill="#fff" />
              </g>
            );
          })}
        </svg>
        {/* coins burst out of a bucket that paid 10× or more */}
        {last && last.multiplier >= 10 && lit === last.bucket && (
          <div key={last.nonce} className="pl-coins" aria-hidden="true" style={{ left: `${((W / 2 + (last.bucket - rows / 2) * S) / W) * 100}%`, top: `${((TOP + rows * S) / H) * 100}%` }}>
            {Array.from({ length: 14 }, (_, k) => <i key={k} style={{ '--a': `${-160 + k * 10 + (k % 3) * 4}deg`, '--d': `${60 + (k % 4) * 22}px`, '--t': `${0.7 + (k % 3) * 0.12}s` } as React.CSSProperties} />)}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

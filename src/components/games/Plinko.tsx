'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err } from './kit';
import { x } from '@/lib/client';
import { sfx } from '@/lib/sound';

const TABLE = [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6]; // must match PLINKO_8 in src/games/fair.ts
const ROWS = 8, S = 36, TOP = 30, CX = 200, HOP = 140;
type Res = { path: number[]; bucket: number; multiplier: number; payout: number; balance: number; nonce: number };
type Ball = { id: number; pts: [number, number][]; t0: number; res: Res };

/** Waypoints: the ball hits one peg per row, then lands in its bucket. */
function waypoints(path: number[]): [number, number][] {
  const pts: [number, number][] = [[CX, 0]];
  let rights = 0;
  for (let i = 0; i <= ROWS; i++) {
    pts.push([CX + (rights - i / 2) * S, TOP + i * S - 10]);
    if (i < ROWS) rights += path[i];
  }
  return pts;
}

export default function Plinko() {
  const b = useBet();
  const balls = useRef<Ball[]>([]); // in a ref: landing has side effects that must run once
  const [now, setNow] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [last, setLast] = useState<Res | null>(null);
  const raf = useRef(0);
  const id = useRef(0);

  // Leaving mid-drop: stop drawing and show the payouts still in flight.
  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    for (const ball of balls.current) b.wallet.release(ball.res.payout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function tick(t: number) {
    const landed = balls.current.filter(ball => t - ball.t0 >= (ROWS + 1) * HOP);
    balls.current = balls.current.filter(ball => !landed.includes(ball));
    for (const ball of landed) {
      b.wallet.release(ball.res.payout);
      setLit(ball.res.bucket);
      setLast(ball.res);
      ball.res.multiplier >= 1 ? sfx.win() : sfx.lose();
    }
    setNow(t);
    raf.current = balls.current.length ? requestAnimationFrame(tick) : 0;
  }

  async function drop() {
    sfx.click();
    const r = await b.send<Res>({ game: 'plinko', wager: b.units });
    if (!r) return;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    for (let i = 1; i <= ROWS; i++) setTimeout(sfx.peg, i * HOP);
    balls.current.push({ id: id.current++, pts: waypoints(r.path), t0: performance.now(), res: r });
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  }

  function pos(ball: Ball): [number, number] {
    const p = Math.max(0, (now - ball.t0) / HOP);
    const i = Math.min(ball.pts.length - 2, Math.floor(p));
    const f = Math.min(1, p - i);
    const [x0, y0] = ball.pts[i], [x1, y1] = ball.pts[i + 1];
    return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * 10];
  }

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} />
        <p className="mut small">Eight rows, nine buckets. Drop as many balls as you like; each one is its own provably fair bet.</p>
        <button className="rv-btn big-btn" onClick={drop} disabled={b.busy}>Drop ball</button>
        <Err text={b.err} />
        {last && <p className={`result-note ${last.multiplier >= 1 ? 'win-text' : 'lose-text'}`}>Landed on {x(last.multiplier)}</p>}
        <Proof nonce={last?.nonce} />
      </div>
      <div className="stage plinko">
        <svg viewBox="0 0 400 370" role="img" aria-label="Plinko board">
          {Array.from({ length: ROWS }, (_, i) => Array.from({ length: i + 3 }, (_, j) => (
            <circle key={`${i}-${j}`} cx={CX + (j - (i + 2) / 2) * S} cy={TOP + i * S} r="4" fill="#C4AEFF" opacity=".75" />
          )))}
          {TABLE.map((m, k) => {
            const cx = CX + (k - 4) * S;
            const fill = m >= 2 ? '#9565FF' : m >= 1 ? '#6540D9' : '#211D2C';
            return (
              <g key={k} style={{ transition: 'transform .2s', transform: lit === k ? 'translateY(4px)' : undefined }}>
                <rect x={cx - 16} y={TOP + ROWS * S + 2} width="32" height="26" rx="6" fill={fill} />
                <text x={cx} y={TOP + ROWS * S + 19} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="Space Grotesk, sans-serif">{m}×</text>
              </g>
            );
          })}
          {balls.current.map(ball => { const [bx, by] = pos(ball); return <circle key={ball.id} cx={bx} cy={by} r="7" fill="#fff" />; })}
        </svg>
      </div>
    </div>
  );
}

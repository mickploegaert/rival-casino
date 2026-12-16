'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, useAuto, AutoFields, BetButton, WagerInput, Proof, Err } from './kit';
import { SlotSymbol } from './SlotSymbol';
import { fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { SLOTS, SLOT_RTP, type SlotId, type SpinResult, type LineSpin, type TumbleStep } from '@/games/slots';

type Cell = { s: string; v?: number };
type Res = SpinResult & { payout: number; balance: number; nonce: number };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const INFO: Record<SlotId, string> = {
  kingdoms: '8 or more of a symbol anywhere pays. Winners vanish and new symbols tumble in. Orbs left on the board multiply the whole win.',
  blades: '10 lines, left to right. The RIVAL wild stands in for any symbol. Three portals start 8 free spins at double pay.',
  sevens: 'Three in a row on any of 5 lines. Sevens pay 50 times the line pay.',
};

export default function SlotMachine({ id }: { id: SlotId }) {
  const def = SLOTS[id];
  const b = useBet();
  const a = useAuto();
  const blank = () => Array.from({ length: def.cols }, (_, c) => Array.from({ length: def.rows }, (_, r) => ({ s: def.symbols[(c * 2 + r) % (def.symbols.length - 1)] })));
  const [grid, setGrid] = useState<Cell[][]>(blank);
  const [spinning, setSpinning] = useState<boolean[]>(() => Array(def.cols).fill(false));
  const [hits, setHits] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState('');
  const [win, setWin] = useState<number | null>(null);
  const [last, setLast] = useState<Res | null>(null);
  const [drop, setDrop] = useState(0); // bumps to replay the drop-in animation
  const [anim, setAnim] = useState(false);
  const [payOpen, setPayOpen] = useState(false); // symbols mount only when open: gradient ids inside a closed <details> would blank every other copy
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  async function reels(target: Cell[][], fast = false) {
    setHits(new Set());
    setSpinning(Array(def.cols).fill(true));
    for (let c = 0; c < def.cols; c++) {
      await sleep(c === 0 ? (fast ? 250 : 450) : fast ? 90 : 140);
      if (!alive.current) return;
      setGrid(g => g.map((col, i) => (i === c ? target[c] : col)));
      setSpinning(s => s.map((v, i) => (i === c ? false : v)));
      sfx.tick();
    }
  }

  async function showLines(spinRes: LineSpin, fast = false) {
    await reels(spinRes.grid.map(col => col.map(s => ({ s }))), fast);
    if (!spinRes.wins.length) return;
    const lines = (def as { lines: number[][] }).lines;
    setHits(new Set(spinRes.wins.flatMap(w => lines[w.line].slice(0, w.count).map((row, col) => `${col}-${row}`))));
    sfx.gem();
    await sleep(fast ? 500 : 800);
  }

  async function showTumble(steps: TumbleStep[]) {
    await reels(steps[0].grid);
    for (let i = 0; i < steps.length - 1; i++) {
      const won = new Set(steps[i].wins.map(w => w.sym));
      setHits(new Set(steps[i].grid.flatMap((col, c) => col.map((cell, r) => (won.has(cell.s) ? `${c}-${r}` : ''))).filter(Boolean)));
      setBanner(steps[i].wins.map(w => `${w.count}× ${w.sym}`).join(' · '));
      sfx.gem();
      await sleep(800);
      if (!alive.current) return;
      setHits(new Set());
      setGrid(steps[i + 1].grid);
      setDrop(d => d + 1);
      await sleep(450);
    }
  }

  async function play(units = b.units) {
    sfx.click();
    setWin(null);
    setBanner('');
    const r = await b.send<Res>({ game: id, wager: units });
    if (!r) return null;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setLast(r);
    setAnim(true);
    try {
      if (r.kind === 'tumble') {
        await showTumble(r.steps);
        if (r.multiplier > 0 && r.orbs > 0) { setBanner(`Orbs multiply the win by ${r.orbs}×`); await sleep(900); }
      } else {
        await showLines(r.base);
        if (r.free.length) {
          setBanner(`${r.free.length} free spins at double pay!`);
          sfx.win();
          await sleep(1200);
          for (let i = 0; i < r.free.length && alive.current; i++) { setBanner(`Free spin ${i + 1} of ${r.free.length}`); await showLines(r.free[i], true); }
        }
      }
    } finally {
      b.wallet.release(r.payout);
      setAnim(false);
    }
    setBanner('');
    setWin(r.multiplier);
    r.multiplier >= 1 ? sfx.win() : r.multiplier > 0 ? sfx.click() : null;
    return { wager: units, payout: r.payout };
  }

  const busy = b.busy || anim;
  const pays = Object.entries(def.pays).map(([sym, p]) => [sym, p.map(v => Math.round(v * def.scale * 100) / 100)] as const);

  return (
    <div className="game">
      <div className="controls">
        <AutoFields a={a} />
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={a.running} />
        <BetButton a={a} b={b} busy={busy} label="Spin" once={play} />
        <Err text={b.err} />
        <p className={`result-note ${win ? 'win-text' : 'mut'}`}>{win === null ? INFO[id] : win > 0 ? `Won ${x(win)} · ${fmt(last!.payout)}` : 'No win this time.'}</p>
        <details className="paytable" onToggle={e => setPayOpen(e.currentTarget.open)}>
          <summary>Pay table · {Math.round(SLOT_RTP * 1000) / 10}% return</summary>
          {payOpen && <table><tbody>{pays.map(([sym, p]) => (
            <tr key={sym}><td><span className="sym-mini"><SlotSymbol id={sym} /></span></td>
              <td>{def.kind === 'tumble' ? p.map((v, i) => `${['8+', '10+', '12+'][i]}: ${v}×`).join(' · ') : p.map((v, i) => `${i + 3}: ${v}×`).join(' · ')}</td></tr>
          ))}</tbody></table>}
          <p className="small mut">Pays are multiples of your total bet.</p>
        </details>
        <Proof nonce={last?.nonce} />
      </div>
      <div className={`stage slot-stage slot-${id}`}>
        <div className="machine" style={{ '--cols': def.cols, '--rows': def.rows } as React.CSSProperties}>
          {grid.map((col, c) => (
            <div key={c} className={`reel ${spinning[c] ? 'spin' : ''}`}>
              {spinning[c]
                ? <div className="strip">{[...def.symbols, ...def.symbols].map((s, i) => <div key={i} className="cell"><SlotSymbol id={s} /></div>)}</div>
                : col.map((cell, r) => (
                  <div key={`${drop}-${r}`} className={`cell land ${hits.has(`${c}-${r}`) ? 'hit' : ''}`} style={{ animationDelay: `${r * 30}ms` }}>
                    <SlotSymbol id={cell.s} value={cell.v} />
                  </div>
                ))}
            </div>
          ))}
        </div>
        {banner && <div className="slot-banner" role="status">{banner}</div>}
        {win !== null && win > 0 && !banner && <div className="slot-win">{x(win)}<span>{fmt(last!.payout)}</span></div>}
      </div>
    </div>
  );
}

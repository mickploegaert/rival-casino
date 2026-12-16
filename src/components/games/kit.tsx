'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useWallet } from '../Wallet';
import { api, toUnits, fmt, x } from '@/lib/client';
import { nextStake, type Adjust } from '@/lib/auto';
import { Btc } from '../icons';

/** Shared bet state: wager input, busy flag, error text and a guarded POST to /api/play. */
export function useBet() {
  const wallet = useWallet();
  const [wager, setWager] = useState('10.00');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function send<T = any>(body: Record<string, unknown>): Promise<T | null> {
    if (wallet.me === undefined) return null; // account still loading
    if (!wallet.me) { wallet.join(); return null; }
    setBusy(true);
    setErr('');
    dispatchEvent(new Event('rival-clear')); // a new bet takes the last win card off the board
    try { return await api<T>('/api/play', body); }
    catch (e) { setErr((e as Error).message); return null; }
    finally { setBusy(false); }
  }
  return { wallet, wager, setWager, units: toUnits(wager), busy, err, setErr, send };
}

export function WagerInput({ wager, setWager, disabled }: { wager: string; setWager: (v: string) => void; disabled?: boolean }) {
  const { me } = useWallet();
  const scale = (k: number) => setWager(Math.max(0.1, (parseFloat(wager) || 0) * k).toFixed(2));
  return (
    <div>
      <label htmlFor="wager">Bet amount</label>
      <div className="field-row">
        <span className="coin-field"><input id="wager" inputMode="decimal" value={wager} disabled={disabled}
          onChange={e => setWager(e.target.value.replace(/[^0-9.]/g, ''))}
          onBlur={() => setWager((parseFloat(wager) || 0.1).toFixed(2))} /><Btc size={16} /></span>
        <button type="button" onClick={() => scale(0.5)} disabled={disabled}>½</button>
        <button type="button" onClick={() => scale(2)} disabled={disabled}>2×</button>
        <button type="button" onClick={() => me && setWager((Math.max(10, me.balance) / 100).toFixed(2))} disabled={disabled || !me} title="Bet your whole balance">Max</button>
      </div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return <div className="stat"><span>{label}</span><b>{value}</b></div>;
}

export function Proof({ nonce }: { nonce?: number }) {
  const { me } = useWallet();
  if (!me) return <p className="proof">Virtual credits only. 18+.</p>;
  return (
    <p className="proof">
      {nonce !== undefined ? `Last bet nonce ${nonce} · ` : ''}Server seed hash {me.seedHash.slice(0, 12)}… · <Link href="/fairness">Verify</Link>
    </p>
  );
}

export const Err = ({ text }: { text: string }) => (text ? <p className="err" role="alert">{text}</p> : null);

type Once = (units?: number) => Promise<{ wager: number; payout: number } | null>;
/** Auto-bet: repeats a bet until the count runs out, a stop is hit, an error occurs or the player stops. */
export function useAuto() {
  const [mode, setMode] = useState<'manual' | 'auto'>('manual');
  const [count, setCount] = useState('10');
  const [stopWin, setStopWin] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [onWin, setOnWin] = useState<Adjust>({ mode: 'reset', pct: '0' });
  const [onLoss, setOnLoss] = useState<Adjust>({ mode: 'reset', pct: '0' });
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  async function run(once: Once, base: number, show: (v: string) => void) {
    stop.current = false;
    setRunning(true);
    setDone(0);
    const n = parseInt(count) || Infinity; // 0 or blank = until stopped
    const win = toUnits(stopWin || '0'), loss = toUnits(stopLoss || '0');
    let profit = 0, stake = base;
    for (let i = 0; i < n && !stop.current; i++) {
      show((stake / 100).toFixed(2));
      const r = await once(stake);
      if (!r) break;
      setDone(i + 1);
      profit += r.payout - r.wager;
      if ((win && profit >= win) || (loss && -profit >= loss)) break;
      stake = nextStake(base, stake, r.payout > r.wager, onWin, onLoss);
      await new Promise(res => setTimeout(res, 350));
    }
    show((base / 100).toFixed(2));
    setRunning(false);
  }
  return { mode, setMode, count, setCount, stopWin, setStopWin, stopLoss, setStopLoss, onWin, setOnWin, onLoss, setOnLoss, running, done, run, halt: () => { stop.current = true; } };
}

function AdjustField({ id, label, v, set, disabled }: { id: string; label: string; v: Adjust; set: (a: Adjust) => void; disabled: boolean }) {
  return (
    <div style={{ gridColumn: '1 / -1' }}>
      <label htmlFor={id}>{label}</label>
      <div className="adjust">
        <div className="seg mini-seg">
          <button type="button" className={v.mode === 'reset' ? 'on' : ''} aria-pressed={v.mode === 'reset'} disabled={disabled} onClick={() => set({ ...v, mode: 'reset' })}>Reset</button>
          <button type="button" className={v.mode === 'increase' ? 'on' : ''} aria-pressed={v.mode === 'increase'} disabled={disabled} onClick={() => set({ ...v, mode: 'increase' })}>Increase by</button>
        </div>
        <input id={id} inputMode="decimal" aria-label={`${label} percentage`} value={v.pct} disabled={disabled || v.mode === 'reset'} onChange={e => set({ ...v, pct: e.target.value.replace(/[^0-9.]/g, '') })} />
        <span className="pct">%</span>
      </div>
    </div>
  );
}

export function AutoFields({ a }: { a: ReturnType<typeof useAuto> }) {
  return (
    <>
      <div className="seg" role="tablist">
        {(['manual', 'auto'] as const).map(m => (
          <button key={m} type="button" role="tab" aria-selected={a.mode === m} className={a.mode === m ? 'on' : ''} disabled={a.running} onClick={() => a.setMode(m)}>
            {m === 'manual' ? 'Manual' : 'Auto'}
          </button>
        ))}
      </div>
      {a.mode === 'auto' && (
        <div className="stats">
          <div style={{ gridColumn: '1 / -1' }}><label htmlFor="auto-count">Number of bets (0 = until stopped)</label>
            <input id="auto-count" inputMode="numeric" value={a.count} disabled={a.running} onChange={e => a.setCount(e.target.value.replace(/\D/g, ''))} /></div>
          <AdjustField id="auto-onwin" label="On win" v={a.onWin} set={a.setOnWin} disabled={a.running} />
          <AdjustField id="auto-onloss" label="On loss" v={a.onLoss} set={a.setOnLoss} disabled={a.running} />
          <div><label htmlFor="auto-win">Stop on profit</label><input id="auto-win" inputMode="decimal" placeholder="0.00" value={a.stopWin} disabled={a.running} onChange={e => a.setStopWin(e.target.value.replace(/[^0-9.]/g, ''))} /></div>
          <div><label htmlFor="auto-loss">Stop on loss</label><input id="auto-loss" inputMode="decimal" placeholder="0.00" value={a.stopLoss} disabled={a.running} onChange={e => a.setStopLoss(e.target.value.replace(/[^0-9.]/g, ''))} /></div>
        </div>
      )}
    </>
  );
}

const HOTKEYS = [['Space', 'Space', 'Bet'], ['KeyA', 'A', 'Halve bet'], ['KeyS', 'S', 'Double bet'], ['KeyD', 'D', 'Minimum bet']] as const;

/** Instant bet (as on Stake): skip the result animation so bets can follow each other right away. Remembered per browser. */
export function useInstant() {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem('rival-instant') === '1'); } catch {} }, []);
  const set = (v: boolean) => { setOn(v); try { localStorage.setItem('rival-instant', v ? '1' : '0'); } catch {} };
  return [on, set] as const;
}

/** The main button: one bet in manual mode, start or stop in auto mode. */
export function BetButton({ a, b, busy, label, once, instant }: { a: ReturnType<typeof useAuto>; b: ReturnType<typeof useBet>; busy: boolean; label: string; once: Once; instant?: ReturnType<typeof useInstant> }) {
  // Hotkeys as on Stake (switch off in the list under the button); ignored while typing or on a focused control.
  const [keys, setKeys] = useState(true);
  useEffect(() => { try { setKeys(localStorage.getItem('rival-hotkeys') !== '0'); } catch {} }, []);
  const fire = useRef((_: string) => {});
  fire.current = k => {
    if (k === 'Space') { if (a.mode === 'manual' && !busy) once(); return; }
    if (busy || a.running) return;
    const w = parseFloat(b.wager) || 0;
    if (k === 'KeyA') b.setWager(Math.max(0.1, w / 2).toFixed(2));
    if (k === 'KeyS') b.setWager(Math.max(0.1, w * 2).toFixed(2));
    if (k === 'KeyD') b.setWager('0.10');
  };
  useEffect(() => {
    if (!keys) return;
    const key = (e: KeyboardEvent) => {
      if (!HOTKEYS.some(h => h[0] === e.code) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, button, a, summary, [contenteditable]')) return;
      e.preventDefault(); fire.current(e.code);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [keys]);
  const toggle = () => setKeys(v => { try { localStorage.setItem('rival-hotkeys', v ? '0' : '1'); } catch {} return !v; });
  const main = a.mode === 'manual'
    ? <button className="rv-btn big-btn" onClick={() => once()} disabled={busy} title={keys ? 'Space' : undefined}>{label}</button>
    : a.running
      ? <button className="rv-btn big-btn ghost" onClick={a.halt}>Stop auto ({a.done})</button>
      : <button className="rv-btn big-btn" onClick={() => a.run(once, b.units, b.setWager)}>Start auto</button>;
  return (
    <>
      {main}
      {instant && <label className="toggle-row instant-row"><input type="checkbox" checked={instant[0]} onChange={e => instant[1](e.target.checked)} /> Instant bet <span className="mut small">(no animation)</span></label>}
      <details className="hotkeys">
        <summary>Hotkeys {keys ? 'on' : 'off'}</summary>
        <label className="hk-toggle"><input type="checkbox" checked={keys} onChange={toggle} /> Use hotkeys</label>
        <ul>{HOTKEYS.map(([c, k, t]) => <li key={c}><kbd>{k}</kbd>{t}</li>)}</ul>
      </details>
    </>
  );
}

/** The result card in the middle of the board after a win (as on Stake): multiplier over the amount won. */
/** Last results as pills, newest first, top right of the board (as on Stake). */
export const Recent = ({ items }: { items: { id: number; v: string; win: boolean; push?: boolean }[] }) => (
  <div className="recent" aria-label="Recent results">{items.map(r => <span key={r.id} className={r.win ? 'win' : r.push ? '' : 'loss'}>{r.v}</span>)}</div>
);

/** Read-only profit line: what the current bet pays at the shown multiplier. */
export function ProfitField({ wager, multiplier }: { wager: number; multiplier: number }) {
  const profit = Math.floor(wager * Math.round(multiplier * 100) / 100) - wager;
  return (
    <div>
      <label htmlFor="profit">Total profit ({multiplier.toFixed(2)}×)</label>
      <span className="coin-field"><input id="profit" readOnly value={(Math.max(0, profit) / 100).toFixed(2)} className="readonly" /><Btc size={16} /></span>
    </div>
  );
}

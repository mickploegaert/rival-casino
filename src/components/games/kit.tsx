'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useWallet } from '../Wallet';
import { api, toUnits } from '@/lib/client';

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
    try { return await api<T>('/api/play', body); }
    catch (e) { setErr((e as Error).message); return null; }
    finally { setBusy(false); }
  }
  return { wallet, wager, setWager, units: toUnits(wager), busy, err, setErr, send };
}

export function WagerInput({ wager, setWager, disabled }: { wager: string; setWager: (v: string) => void; disabled?: boolean }) {
  const scale = (k: number) => setWager(Math.max(0.1, (parseFloat(wager) || 0) * k).toFixed(2));
  return (
    <div>
      <label htmlFor="wager">Bet amount</label>
      <div className="field-row">
        <input id="wager" inputMode="decimal" value={wager} disabled={disabled}
          onChange={e => setWager(e.target.value.replace(/[^0-9.]/g, ''))}
          onBlur={() => setWager((parseFloat(wager) || 0.1).toFixed(2))} />
        <button type="button" onClick={() => scale(0.5)} disabled={disabled}>½</button>
        <button type="button" onClick={() => scale(2)} disabled={disabled}>2×</button>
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

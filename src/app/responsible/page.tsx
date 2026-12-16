'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
import { useWallet } from '@/components/Wallet';

const BREAKS = [[24, 'A day'], [168, 'A week'], [720, 'A month']] as const;

export default function Responsible() {
  const { me, reload, join } = useWallet();
  const [msg, setMsg] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState<number | null>(null);

  async function takeBreak(hours: number) {
    try { await api('/api/account', { action: 'break', hours }); await reload(); setConfirm(null); setMsg('Your break has started.'); }
    catch (e) { setMsg((e as Error).message); }
  }
  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    try { await api('/api/account', { action: 'password', password: pw }); await reload(); setPw(''); setMsg('Password saved. You can now sign in from any device.'); }
    catch (err) { setMsg((err as Error).message); }
  }

  return (
    <div className="wrap page">
      <h1>Responsible play</h1>
      <p className="mut" style={{ maxWidth: '62ch' }}>RIVAL is a free prototype with virtual credits that cannot be bought or cashed out. Habits still matter. If play stops being fun, step away.</p>
      <div className="cards">
        <div className="panel" id="breaks">
          <h3>Take a break</h3>
          {me?.pausedUntil ? <p>You are on a break until <b>{new Date(me.pausedUntil).toLocaleString()}</b>. Betting is blocked until then, and the break cannot be shortened.</p> : <>
            <p className="mut">Blocks every bet on your account. A break cannot be shortened once started.</p>
            {!me ? <button className="rv-btn" onClick={() => join('login')}>Sign in first</button> : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {BREAKS.map(([h, l]) => confirm === h
                  ? <button key={h} className="rv-btn" onClick={() => takeBreak(h)}>Confirm: {l.toLowerCase()}</button>
                  : <button key={h} className="rv-btn ghost" onClick={() => setConfirm(h)}>{l}</button>)}
              </div>
            )}
          </>}
        </div>
        <div className="panel" id="password">
          <h3>{me?.hasPassword === false ? 'Keep this account' : 'Your account'}</h3>
          {me?.hasPassword === false ? (
            <form onSubmit={savePassword}>
              <p className="mut">This account was made before passwords existed. Add one so you can sign in again later.</p>
              <label htmlFor="new-pw">New password</label>
              <div className="field-row"><input id="new-pw" type="password" minLength={8} value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" /><button className="rv-btn" style={{ minWidth: 0 }}>Save</button></div>
            </form>
          ) : <p className="mut">Signed in accounts keep their history and seeds. Sessions end after 30 days.</p>}
        </div>
        <div className="panel">
          <h3>Need to talk to someone?</h3>
          <p className="mut">If gambling worries you or someone close to you, free and confidential help exists in most countries. In the Netherlands, call the AGOG helpline or visit loketkansspel.nl. In the UK, call the National Gambling Helpline on 0808 8020 133.</p>
        </div>
      </div>
      {msg && <p role="status" style={{ marginTop: 16 }}>{msg}</p>}
    </div>
  );
}

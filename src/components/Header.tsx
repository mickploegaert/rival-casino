'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useWallet } from './Wallet';
import { api, fmt } from '@/lib/client';
import { isMuted, setMuted } from '@/lib/sound';

const NAV = [['/', 'Lobby'], ['/fairness', 'Fairness'], ['/history', 'My bets']] as const;

export function Header() {
  const { me, shown, join, setBalance } = useWallet();
  const path = usePathname();
  const [muted, setM] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => setM(isMuted()), []);

  async function refill() {
    try { setBalance((await api<{ balance: number }>('/api/refill', {})).balance); }
    catch (e) { setMsg((e as Error).message); setTimeout(() => setMsg(''), 3000); }
  }

  return (
    <header className="site-head">
      <div className="wrap head-row">
        <Link href="/" className="logo" aria-label="RIVAL home"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" /></Link>
        <nav className="main-nav">
          {NAV.map(([href, label]) => <Link key={href} href={href} className={path === href ? 'on' : ''}>{label}</Link>)}
        </nav>
        <span className="grow" />
        <button className="icon-btn" type="button" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={muted}
          onClick={() => { setMuted(!muted); setM(!muted); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />{muted
            ? <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />}</svg>
        </button>
        {me === undefined ? null : me ? (
          <div className="balance" title={msg || 'Virtual credits'}>
            <span className="coin" aria-hidden="true" />
            <b>{fmt(shown)}</b>
            {me.balance < 10_000 && <button type="button" className="mini" onClick={refill}>Refill</button>}
            <span className="who">{me.name}</span>
          </div>
        ) : (
          <button className="rv-btn" type="button" onClick={join}>Play free</button>
        )}
      </div>
      {msg && <div className="toast" role="status">{msg}</div>}
    </header>
  );
}

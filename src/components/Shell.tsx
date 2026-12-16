'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useWallet } from './Wallet';
import { Icon } from './icons';
import { api, fmt } from '@/lib/client';
import { isMuted, setMuted } from '@/lib/sound';
import { ORIGINALS, SLOT_GAMES } from '@/lib/games';

const MORE = [['/race', 'Ladder race', 'race'], ['/fairness', 'Fairness', 'fair'], ['/history', 'My bets', 'bets'], ['/responsible', 'Responsible play', 'care']] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { try { setCollapsed(localStorage.getItem('rival-sidebar') === '1'); } catch {} }, []);
  useEffect(() => setDrawer(false), [path]);
  const toggle = () => {
    if (window.matchMedia('(max-width: 900px)').matches) return setDrawer(d => !d);
    setCollapsed(c => { try { localStorage.setItem('rival-sidebar', c ? '0' : '1'); } catch {} return !c; });
  };
  const link = (href: string, label: string, icon: string) => (
    <Link key={href} href={href} className={`side-link ${path === href ? 'on' : ''}`} title={collapsed ? label : undefined}>
      <Icon name={icon} /><span>{label}</span>
    </Link>
  );

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer-open' : ''}`}>
      <aside className="sidebar" aria-label="Main">
        <div className="side-head">
          <button className="icon-btn" type="button" onClick={toggle} aria-label="Toggle menu"><Icon name="menu" /></button>
          <Link href="/" className="side-logo" aria-label="RIVAL home"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" /></Link>
        </div>
        <nav className="side-nav">
          {link('/', 'Lobby', 'lobby')}
          <p className="side-title">Originals</p>
          {ORIGINALS.map(g => link(`/games/${g.slug}`, g.name, g.slug))}
          <p className="side-title">Slots</p>
          {SLOT_GAMES.map(g => link(`/games/${g.slug}`, g.name, 'slots'))}
          <p className="side-title">More</p>
          {MORE.map(([h, l, i]) => link(h, l, i))}
        </nav>
        <p className="side-foot">Virtual credits only. 18+</p>
      </aside>
      {drawer && <div className="drawer-scrim" onClick={() => setDrawer(false)} />}

      <div className="page-col">
        <TopBar onMenu={toggle} />
        <main className={`main ${path === '/' ? 'home' : ''}`}>{children}</main>
        <footer className="site-foot">
          <div className="foot-grid">
            <div><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" height={16} /><p>Play. Compete. Repeat.</p></div>
            <div><b>Originals</b>{ORIGINALS.slice(0, 4).map(g => <Link key={g.slug} href={`/games/${g.slug}`}>{g.name}</Link>)}</div>
            <div><b>Platform</b><Link href="/race">Ladder race</Link><Link href="/fairness">Provably fair</Link><Link href="/history">My bets</Link></div>
            <div><b>Play safe</b><Link href="/responsible">Responsible play</Link><span>18+ only</span></div>
          </div>
          <p className="foot-note">Prototype. Virtual credits only: no deposits, no withdrawals, no purchases, no cash value.</p>
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="Quick">
        <button type="button" onClick={toggle}><Icon name="menu" /><span>Menu</span></button>
        <Link href="/" className={path === '/' ? 'on' : ''}><Icon name="lobby" /><span>Lobby</span></Link>
        <Link href="/games/crash" className={path === '/games/crash' ? 'on' : ''}><Icon name="crash" /><span>Crash</span></Link>
        <Link href="/games/duel" className={path === '/games/duel' ? 'on' : ''}><Icon name="duel" /><span>Duels</span></Link>
        <Link href="/history" className={path === '/history' ? 'on' : ''}><Icon name="bets" /><span>Bets</span></Link>
      </nav>
    </div>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { me, shown, join, setBalance } = useWallet();
  const [muted, setM] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => setM(isMuted()), []);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  async function refill() {
    try { setBalance((await api<{ balance: number }>('/api/refill', {})).balance); flash('Topped up to 10,000 credits'); }
    catch (e) { flash((e as Error).message); }
  }
  return (
    <header className="topbar">
      <button className="icon-btn mobile-only" type="button" onClick={onMenu} aria-label="Open menu"><Icon name="menu" /></button>
      <Link href="/" className="top-logo mobile-only" aria-label="RIVAL home"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" /></Link>
      <span className="grow" />
      {me && (
        <div className="wallet">
          <span className="coin" aria-hidden="true" />
          <b>{fmt(shown)}</b>
          <button type="button" className="wallet-btn" onClick={refill} disabled={me.balance >= 10_000} title={me.balance >= 10_000 ? 'Refills unlock below 100 credits' : 'Refill to 10,000'}>Refill</button>
        </div>
      )}
      <span className="grow" />
      <button className="icon-btn" type="button" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={muted} onClick={() => { setMuted(!muted); setM(!muted); }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />{muted
          ? <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />}</svg>
      </button>
      {me === undefined ? <span style={{ width: 160 }} /> : me ? <AccountMenu flash={flash} /> : (
        <div className="auth-btns">
          <button className="rv-btn ghost" type="button" onClick={() => join('login')}>Sign in</button>
          <button className="rv-btn" type="button" onClick={() => join('register')}>Register</button>
        </div>
      )}
      {msg && <div className="toast" role="status">{msg}</div>}
    </header>
  );
}

function AccountMenu({ flash }: { flash: (t: string) => void }) {
  const { me, reload } = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  async function logout() { await api('/api/account', { action: 'logout' }); await reload(); flash('Signed out'); }
  return (
    <div className="acct" ref={ref}>
      <button type="button" className="acct-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="avatar" aria-hidden="true">{me!.name[0].toUpperCase()}</span><span className="acct-name">{me!.name}</span>
      </button>
      {open && (
        <div className="menu" role="menu">
          {!me!.hasPassword && <Link href="/responsible#password" className="warn">Add a password to keep this account</Link>}
          <Link href="/history">My bets</Link>
          <Link href="/fairness">Seeds and fairness</Link>
          <Link href="/responsible">Take a break</Link>
          <button type="button" onClick={logout}>Sign out</button>
        </div>
      )}
    </div>
  );
}

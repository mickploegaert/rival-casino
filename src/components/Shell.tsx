'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useWallet } from './Wallet';
import { Icon } from './icons';
import { ChatSidebar } from './Chat';
import { api, fmt } from '@/lib/client';
import { isMuted, setMuted } from '@/lib/sound';
import { ORIGINALS, SLOT_GAMES } from '@/lib/games';
import { LICENCE } from '@/lib/compliance';

const TOP_NAV = [['/originals', 'Originals', 'originals'], ['/slots', 'Slots', 'slots'], ['/games/duel', 'Duels', 'duel'], ['/race', 'Ladder race', 'race']] as const;
const INSIDE = [['/fairness', 'Fairness', 'fair'], ['/history', 'My bets', 'bets'], ['/responsible', 'Responsible play', 'care']] as const;

const stored = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const store = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} };

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [chat, setChat] = useState(false);
  useEffect(() => {
    setCollapsed(stored('rival-sidebar', false));
    setChat(window.matchMedia('(min-width: 1100px)').matches && stored('rival-chat', true));
  }, []);
  useEffect(() => { if (window.matchMedia('(max-width: 1099px)').matches) setChat(false); }, [path]);
  const toggleSide = () => setCollapsed(c => (store('rival-sidebar', !c), !c));
  const toggleChat = () => setChat(c => (store('rival-chat', !c), !c));
  const link = (href: string, label: string, icon: string) => (
    <Link key={href} href={href} className={`side-link ${path === href ? 'on' : ''}`} title={collapsed ? label : undefined} aria-current={path === href ? 'page' : undefined}>
      <Icon name={icon} /><span>{label}</span>
    </Link>
  );
  const section = path === '/slots' || SLOT_GAMES.some(g => path === `/games/${g.slug}`) ? 'slots' : path === '/' ? 'home' : 'originals';

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${chat ? 'chat-open' : ''}`}>
      <TopBar onMenu={toggleSide} chat={chat} onChat={toggleChat} path={path} />
      <aside className="sidebar" aria-label="Main">
        <div className="side-pill">
          <div className="side-toggles">
            <Link href="/" className={section === 'home' ? 'on' : ''} aria-label="Home" title="Home"><Icon name="home" /></Link>
            <Link href="/originals" className={section === 'originals' ? 'on' : ''} aria-label="Originals" title="Originals"><Icon name="originals" /></Link>
            <Link href="/slots" className={section === 'slots' ? 'on' : ''} aria-label="Slots" title="Slots"><Icon name="slots" /></Link>
          </div>
          <nav className="side-nav">
            <p className="side-title">Originals</p>
            {ORIGINALS.map(g => link(`/games/${g.slug}`, g.name, g.slug))}
            <p className="side-title">Slots</p>
            {SLOT_GAMES.map(g => link(`/games/${g.slug}`, g.name, 'slots'))}
            <p className="side-title">Rewards</p>
            {link('/race', 'Ladder race', 'race')}
            <p className="side-title">Inside</p>
            {INSIDE.map(([h, l, i]) => link(h, l, i))}
          </nav>
        </div>
      </aside>

      <div className="page-col">
        <main className={`main ${path === '/' ? 'home' : ''}`} id="main">{children}</main>
        <Footer />
      </div>

      <ChatSidebar open={chat} onClose={toggleChat} />
      {chat && <div className="chat-scrim" onClick={toggleChat} />}
    </div>
  );
}

function TopBar({ onMenu, chat, onChat, path }: { onMenu: () => void; chat: boolean; onChat: () => void; path: string }) {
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
      <a href="#main" className="skip">Skip to content</a>
      <button className="icon-btn" type="button" onClick={onMenu} aria-label="Collapse or expand menu"><Icon name="menu" /></button>
      <Link href="/" className="top-logo" aria-label="RIVAL home"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" /></Link>
      <nav className="top-nav" aria-label="Sections">
        {TOP_NAV.map(([h, l, i]) => <Link key={h} href={h} className={path === h ? 'on' : ''}><Icon name={i} size={18} />{l}</Link>)}
      </nav>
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
      <button className={`icon-btn ${chat ? 'on' : ''}`} type="button" aria-label={chat ? 'Hide chat' : 'Show chat'} aria-pressed={chat} onClick={onChat}><Icon name="chat" /></button>
      {me === undefined ? <span style={{ width: 160 }} /> : me ? <AccountMenu flash={flash} /> : (
        <div className="auth-btns">
          <button className="rv-btn ghost" type="button" onClick={() => join('login')}>Login</button>
          <button className="rv-btn" type="button" onClick={() => join('register')}>Register</button>
        </div>
      )}
      {msg && <div className="toast" role="status">{msg}</div>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-foot">
      <div className="foot-grid">
        <div className="foot-brand"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" height={18} /><p>Play. Compete. Repeat.</p>
          <div className="foot-social" aria-label="Social">
            {['x', 'discord', 'youtube'].map(s => <span key={s} title="Coming later" aria-label={`${s} (coming later)`}><Icon name={s} size={18} /></span>)}
          </div>
        </div>
        <div><b>Originals</b>{ORIGINALS.map(g => <Link key={g.slug} href={`/games/${g.slug}`}>{g.name}</Link>)}</div>
        <div><b>Slots</b>{SLOT_GAMES.map(g => <Link key={g.slug} href={`/games/${g.slug}`}>{g.name}</Link>)}<Link href="/slots">All slots</Link></div>
        <div><b>Community</b><Link href="/race">Ladder race</Link><Link href="/games/duel">Open duels</Link><span>Live chat</span></div>
        <div><b>About</b><Link href="/fairness">Provably fair</Link><Link href="/history">My bets</Link><span>Payments: disabled</span></div>
        <div><b>Play safe</b><Link href="/responsible">Responsible play</Link><Link href="/responsible#breaks">Take a break</Link><a href="https://www.loketkansspel.nl" target="_blank" rel="noreferrer">Loket Kansspel (NL)</a><span className="age">18+</span></div>
      </div>
      <p className="foot-note">
        {LICENCE.text} Prototype with virtual credits only: no deposits, no withdrawals, no purchases, no cash value.
        Gambling can be addictive; play for fun and stop when it stops being fun.
      </p>
    </footer>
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

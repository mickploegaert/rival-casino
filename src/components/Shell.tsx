'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useWallet } from './Wallet';
import { Icon } from './icons';
import { ChatSidebar } from './Chat';
import { api, fmt } from '@/lib/client';
import { isMuted, setMuted } from '@/lib/sound';
import { ORIGINALS } from '@/lib/games';
import { LICENCE } from '@/lib/compliance';
import { getFavs } from '@/lib/favorites';
import { gameBySlug } from '@/lib/games';
import { levelOf } from '@/lib/levels';
import { LevelRing } from './Level';
import { CasinoDivider } from './CasinoDivider';
import { WinToasts } from './WinToast';

const TOP_NAV = [['/originals', 'Originals', 'originals'], ['/casino', 'Casino', 'slots'], ['/games/duel', 'Duels', 'duel'], ['/race', 'Ladder race', 'race']] as const;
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
  const section = path.startsWith('/casino') ? 'casino' : path === '/' ? 'home' : 'originals';
  const { favs, recent, forYou } = usePersonal(path);

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${chat ? 'chat-open' : ''}`}>
      <TopBar onMenu={toggleSide} chat={chat} onChat={toggleChat} path={path} />
      <aside className="sidebar" aria-label="Main">
        <div className="side-pill">
          <div className="side-toggles">
            <Link href="/" className={section === 'home' ? 'on' : ''} aria-label="Home" title="Home"><Icon name="home" /></Link>
            <Link href="/originals" className={section === 'originals' ? 'on' : ''} aria-label="Originals" title="Originals"><Icon name="originals" /></Link>
            <Link href="/casino" className={section === 'casino' ? 'on' : ''} aria-label="Casino" title="Casino"><Icon name="slots" /></Link>
          </div>
          <nav className="side-nav">
            {favs.length > 0 && <><p className="side-title">Favourites</p>{favs.map(g => link(`/games/${g}`, gameBySlug(g)?.name ?? g, g))}</>}
            {recent.length > 0 && <><p className="side-title">Continue playing</p>{recent.map(g => link(`/games/${g}`, gameBySlug(g)?.name ?? g, g))}</>}
            {forYou.length > 0 && <><p className="side-title">Games for you</p>{forYou.map(g => link(`/games/${g}`, gameBySlug(g)?.name ?? g, g))}</>}
            <p className="side-title">Originals</p>
            {ORIGINALS.map(g => link(`/games/${g.slug}`, g.name, g.slug))}
            <p className="side-title">Casino</p>
            {link('/casino', 'Slots', 'slots')}
            <p className="side-title">Rewards</p>
            {link('/race', 'Ladder race', 'race')}
            <p className="side-title">You</p>
            {link('/profile', 'Stats and level', 'stats')}
            <p className="side-title">Inside</p>
            {INSIDE.map(([h, l, i]) => link(h, l, i))}
          </nav>
        </div>
      </aside>

      <div className="page-col">
        <main className={`main ${path === '/' ? 'home' : ''}`} id="main">{children}</main>
        <WinToasts />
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
  const [solid, setSolid] = useState(false);
  useEffect(() => setM(isMuted()), []);
  useEffect(() => {
    const on = () => setSolid(scrollY > 40);
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  async function refill() {
    try { setBalance((await api<{ balance: number }>('/api/refill', {})).balance); flash('+10,000 play credits'); }
    catch (e) { flash((e as Error).message); }
  }
  return (
    <header className={`topbar ${path === '/' && !solid ? 'clear' : ''}`}>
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
          <button type="button" className="wallet-btn" onClick={refill} title="Add 10,000 play credits">Refill</button>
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
    <footer className="site-foot-wrap">
      <CasinoDivider />
      <div className="site-foot">
        <div className="foot-grid">
          <div className="foot-brand"><img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" height={18} /><p>Play. Compete. Repeat.</p>
            <div className="foot-social" aria-label="Social">
              {['x', 'discord', 'youtube'].map(s => <span key={s} title="Coming later" aria-label={`${s} (coming later)`}><Icon name={s} size={18} /></span>)}
            </div>
            <label htmlFor="lang" className="sr-only">Language</label>
            <select id="lang" className="lang" defaultValue="en"><option value="en">English</option><option value="nl" disabled>Nederlands (soon)</option></select>
          </div>
          <div><b>Casino</b><Link href="/casino">Demo slots</Link><Link href="/casino">Providers</Link></div>
          <div><b>Originals</b>{ORIGINALS.slice(0, 6).map(g => <Link key={g.slug} href={`/games/${g.slug}`}>{g.name}</Link>)}</div>
          <div><b>Support</b><Link href="/responsible">Responsible play</Link><Link href="/responsible#breaks">Take a break</Link><a href="https://www.loketkansspel.nl" target="_blank" rel="noreferrer">Loket Kansspel (NL)</a></div>
          <div><b>About</b><Link href="/fairness">Provably fair</Link><Link href="/race">Ladder race</Link><Link href="/profile">Levels</Link></div>
          <div><b>Legal</b><span>{LICENCE.text}</span><span>No deposits or withdrawals</span><span className="age">18+</span></div>
        </div>
        <div className="foot-chips" aria-label="Studios">{['Pragmatic Play', 'Nolimit City', 'Hacksaw Gaming', 'Evolution', 'SlotsLaunch demos'].map(c => <span key={c} className="chip">{c}</span>)}</div>
        <p className="foot-note">RIVAL is a play-money demo, no real-money gambling. 18+ · <Link href="/responsible">Responsible gaming</Link> · © {new Date().getFullYear()} RIVAL</p>
      </div>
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
        <LevelRing wagered={me!.wagered} name={me!.name} /><span className="acct-name">{me!.name}<small>Level {levelOf(me!.wagered).level}</small></span>
      </button>
      {open && (
        <div className="menu" role="menu">
          {!me!.hasPassword && <Link href="/responsible#password" className="warn">Add a password to keep this account</Link>}
          <Link href="/profile">Stats and level</Link>
          <Link href="/history">My bets</Link>
          <Link href="/fairness">Seeds and fairness</Link>
          <Link href="/responsible">Take a break</Link>
          <button type="button" onClick={logout}>Sign out</button>
        </div>
      )}
    </div>
  );
}

/** Sidebar personal lists: favourites (this browser), games you played last, and ones you have not tried. */
function usePersonal(path: string) {
  const { me } = useWallet();
  const [favs, setFavs] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    const load = () => setFavs(getFavs().filter(g => gameBySlug(g)));
    load(); addEventListener('rival-favs', load);
    return () => removeEventListener('rival-favs', load);
  }, []);
  useEffect(() => {
    if (!me) return setRecent([]);
    api<{ recent: string[] }>('/api/profile?recent').then(r => setRecent(r.recent.filter(g => gameBySlug(g)).slice(0, 3))).catch(() => {});
  }, [me, path]);
  const forYou = me ? ORIGINALS.map(g => g.slug).filter(g => !recent.includes(g) && !favs.includes(g)).slice(0, 2) : [];
  return { favs, recent, forYou };
}

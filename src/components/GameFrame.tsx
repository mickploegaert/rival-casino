'use client';
import { Missions } from './Missions';
import { RecentStrip } from './WinToast';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GameView } from './games/GameView';
import { BetsBoard } from './Live';
import { Icon } from './icons';
import { useWallet } from './Wallet';
import { useStats } from './Stats';
import { api, fmt } from '@/lib/client';
import { GAMES, gameBySlug, artOf } from '@/lib/games';
import { isMuted, setMuted } from '@/lib/sound';
import { getFavs, toggleFav } from '@/lib/favorites';

type Mine = { game: string; wager: number; payout: number; created_at: number };

/** Game page template: the game card with a bottom bar, then info, games for you and the bet table. */
export function GameFrame({ slug }: { slug: string }) {
  const g = gameBySlug(slug)!;
  const frame = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<'' | 'settings' | 'stats' | 'fair'>('');
  const { playing } = useStats();

  // Hotkey: Space presses the main bet button, unless typing in a field.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.code !== 'Space' || t.closest('input, select, textarea, button, a, [role=dialog]') || !frame.current) return;
      const btn = frame.current.querySelector<HTMLButtonElement>('.big-btn:not(:disabled)');
      if (btn) { e.preventDefault(); btn.click(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())?.catch(() => {});
  const others = GAMES.filter(o => o.slug !== slug).sort((a, b) => Number(b.kind === g.kind) - Number(a.kind === g.kind)).slice(0, 5);
  const edge = Math.round((100 - g.rtp) * 10) / 10;

  return (
    <div className="game-page" style={{ '--c': g.color } as React.CSSProperties}>
      <div className="game-frame" ref={frame}>
        <GameView slug={slug} />
        {!['dice', 'limbo', 'bullrun', 'crash'].includes(slug) && <RecentStrip game={slug} />}
        <div className="game-bar">
          <div className="bar-left">
            <button type="button" className={panel === 'settings' ? 'on' : ''} aria-label="Settings" aria-pressed={panel === 'settings'} onClick={() => setPanel(p => (p === 'settings' ? '' : 'settings'))}><Icon name="settings" size={18} /></button>
            <button type="button" className={panel === 'stats' ? 'on' : ''} aria-label="Session stats" aria-pressed={panel === 'stats'} onClick={() => setPanel(p => (p === 'stats' ? '' : 'stats'))}><Icon name="stats" size={18} /></button>
            <button type="button" aria-label="Fullscreen" onClick={fullscreen}><Icon name="expand" size={18} /></button>
          </div>
          <img src="/brand/rival-logo.webp" alt="RIVAL" className="bar-logo" />
          <button type="button" className="fair-btn" onClick={() => setPanel('fair')}><Icon name="fair" size={16} />Fairness</button>
          {panel === 'settings' && <Settings />}
          {panel === 'stats' && <SessionStats slug={slug} />}
        </div>
      </div>
      {panel === 'fair' && <FairnessModal slug={slug} onClose={() => setPanel('')} />}

      <div className="game-below">
        <section className="panel game-info">
          <div className="info-head">
            <img src={artOf(slug)} alt="" className="info-art" />
            <div>
              <h1>{g.name}</h1>
              <p className="mut small">RIVAL Originals · <span className="dot" />{playing[slug] ?? 0} playing</p>
              <Follow slug={slug} />
            </div>
          </div>
          <div className="info-facts">
            <div><span>RTP</span><b>{g.rtp}%</b></div>
            <div><span>House edge</span><b>{edge}%</b></div>
            <div><span>Provably fair</span><b>Yes</b></div>
          </div>
          <div className="tag-row">{g.tags.map(t => <span key={t} className="tag">{t}</span>)}</div>
          <p>{g.about}</p>
          <details><summary>What does {g.rtp}% RTP mean?</summary><p className="mut small">Over a very large number of bets, {g.rtp} of every 100 credits staked are paid back. In a short session anything can happen. Credits here are virtual and have no value.</p></details>
          <details><summary>Can I check a result?</summary><p className="mut small">Yes. Open Fairness below the game: rotate your seeds to reveal the old server seed and recompute any bet.</p></details>
          <details><summary>Hotkeys</summary><p className="mut small">Space places a bet (or starts and stops auto) when no field is selected.</p></details>
        </section>
        <aside className="panel for-you">
          <h3>Games for you</h3>
          {others.map(o => (
            <Link key={o.slug} href={`/games/${o.slug}`} className="for-you-row">
              <img src={artOf(o.slug)} alt="" /><span><b>{o.name}</b><small>{o.rtp}% RTP · {playing[o.slug] ?? 0} playing</small></span>
            </Link>
          ))}
        </aside>
      </div>
      <Missions />
      <BetsBoard game={slug} />
    </div>
  );
}

export function Follow({ slug }: { slug: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(getFavs().includes(slug)), [slug]);
  return <button type="button" className={`follow ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setOn(toggleFav(slug))}><Icon name="star" size={16} />{on ? 'Favourite' : 'Add to favourites'}</button>;
}

function Settings() {
  const [muted, setM] = useState(false);
  useEffect(() => setM(isMuted()), []);
  return (
    <div className="bar-pop" role="dialog" aria-label="Settings">
      <label className="check"><input type="checkbox" checked={!muted} onChange={() => { setMuted(!muted); setM(!muted); }} />Sound effects</label>
      <p className="small mut">Hotkey: Space to bet.</p>
    </div>
  );
}

/** Live stats as on Stake: your bets on this game since you pressed Reset (or the last 50), with a running profit line. Updates after every bet. */
function SessionStats({ slug }: { slug: string }) {
  const [bets, setBets] = useState<Mine[] | null>(null);
  const key = `rival-stats-${slug}`;
  const [from, setFrom] = useState(() => { try { return Number(sessionStorage.getItem(key) || 0); } catch { return 0; } });
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const load = () => api<{ bets: Mine[] }>('/api/bets?mine').then(d => setBets(d.bets.filter(b => b.game === slug && b.created_at > from).reverse())).catch(() => setBets([]));
    const soon = () => { clearTimeout(t); t = setTimeout(load, 600); };
    load();
    addEventListener('rival-result', soon);
    return () => { clearTimeout(t); window.removeEventListener('rival-result', soon); };
  }, [slug, from]);
  const reset = () => { const now = Date.now(); try { sessionStorage.setItem(key, String(now)); } catch {} setFrom(now); };
  if (!bets) return <div className="bar-pop" role="dialog" aria-label="Stats"><p className="small mut">Loading…</p></div>;
  const wagered = bets.reduce((t, b) => t + b.wager, 0), profit = bets.reduce((t, b) => t + b.payout - b.wager, 0), wins = bets.filter(b => b.payout > b.wager).length;
  let c = 0;
  const pts = [0, ...bets.map(b => (c += b.payout - b.wager))];
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1, W = 260, H = 90;
  const X = (k: number) => (k / Math.max(1, pts.length - 1)) * W, Y = (v: number) => 4 + (1 - (v - lo) / span) * (H - 8), zero = Y(0);
  const line = pts.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  return (
    <div className="bar-pop stats-pop" role="dialog" aria-label="Live stats">
      <div className="stats-top"><b>Live stats</b><button type="button" className="chip" onClick={reset}>Reset</button></div>
      <p className="small mut">{from ? 'Since your reset' : 'Your last bets here'} · {bets.length} bet{bets.length === 1 ? '' : 's'}</p>
      <div><span>Profit</span><b className={profit >= 0 ? 'win-text' : 'lose-text'}>{profit >= 0 ? '+' : ''}{fmt(profit)}</b></div>
      <div><span>Wagered</span><b>{fmt(wagered)}</b></div>
      <div><span>Wins</span><b className="win-text">{wins}</b></div>
      <div><span>Losses</span><b className="lose-text">{bets.length - wins}</b></div>
      <div><span>Win rate</span><b>{bets.length ? Math.round((wins / bets.length) * 100) : 0}%</b></div>
      {pts.length > 2 ? (
        <svg className="stats-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Profit line, now ${fmt(profit)}`}>
          <defs>
            <clipPath id="st-up"><rect x="0" y="0" width={W} height={zero} /></clipPath>
            <clipPath id="st-dn"><rect x="0" y={zero} width={W} height={H - zero} /></clipPath>
          </defs>
          <path d={`${line}L${W},${zero}L0,${zero}Z`} fill="rgba(47,214,160,.18)" clipPath="url(#st-up)" />
          <path d={`${line}L${W},${zero}L0,${zero}Z`} fill="rgba(229,72,77,.2)" clipPath="url(#st-dn)" />
          <line x1="0" x2={W} y1={zero} y2={zero} stroke="rgba(255,255,255,.18)" strokeDasharray="3 3" />
          <path d={line} fill="none" stroke="#2fd6a0" strokeWidth="2" clipPath="url(#st-up)" vectorEffect="non-scaling-stroke" />
          <path d={line} fill="none" stroke="#e5484d" strokeWidth="2" clipPath="url(#st-dn)" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : <p className="small mut">Play a couple of bets to see the line.</p>}
    </div>
  );
}

function FairnessModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { me, reload, join } = useWallet();
  const [client, setClient] = useState('');
  const [msg, setMsg] = useState('');
  const [v, setV] = useState({ serverSeed: '', clientSeed: '', nonce: '0' });
  const [out, setOut] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('button, input')?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  async function rotate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/seeds', { clientSeed: client });
      const { seeds } = await api<{ seeds: { seed: string }[] }>('/api/seeds');
      await reload();
      setV(s => ({ ...s, serverSeed: seeds[0]?.seed ?? '', clientSeed: me!.clientSeed }));
      setClient('');
      setMsg('New seeds active. The previous server seed is filled in below so you can check past bets.');
    } catch (err) { setMsg((err as Error).message); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    try { setOut(JSON.stringify(await api('/api/verify', { game: slug, ...v, nonce: Number(v.nonce), mines: 3, rows: 8, risk: 'medium', doors: 4 }), null, 2)); }
    catch (err) { setOut((err as Error).message); }
  }
  return (
    <div className="scrim" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="dialog fair-dialog" role="dialog" aria-modal="true" aria-labelledby="fair-title" ref={box}>
        <div className="fair-top"><h2 id="fair-title">Fairness</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button></div>
        {!me ? <button className="rv-btn" onClick={() => join('register')}>Register to get your own seeds</button> : <>
          <div className="kv"><label>Active server seed (hashed)</label><code>{me.seedHash}</code></div>
          <div className="kv"><label>Client seed</label><code>{me.clientSeed}</code></div>
          <div className="kv"><label>Next nonce</label><code>{me.nonce}</code></div>
          <form onSubmit={rotate}>
            <label htmlFor="fm-client">New client seed (blank for random)</label>
            <div className="field-row"><input id="fm-client" value={client} onChange={e => setClient(e.target.value)} maxLength={32} /><button className="rv-btn" style={{ minWidth: 0 }}>Rotate</button></div>
          </form>
          {msg && <p className="small mut" role="status">{msg}</p>}
        </>}
        <form onSubmit={verify} className="fm-verify">
          <h3>Verify a bet</h3>
          <div><label htmlFor="fm-ss">Server seed (revealed)</label><input id="fm-ss" value={v.serverSeed} onChange={e => setV({ ...v, serverSeed: e.target.value })} /></div>
          <div className="two"><div><label htmlFor="fm-cs">Client seed</label><input id="fm-cs" value={v.clientSeed} onChange={e => setV({ ...v, clientSeed: e.target.value })} /></div>
            <div><label htmlFor="fm-n">{slug === 'crash' ? 'Round' : 'Nonce'}</label><input id="fm-n" inputMode="numeric" value={v.nonce} onChange={e => setV({ ...v, nonce: e.target.value })} /></div></div>
          <button className="rv-btn">Recompute</button>
          {out && <pre>{out}</pre>}
          <Link href="/fairness" className="small">Full verify tool with every game option</Link>
        </form>
      </div>
    </div>
  );
}

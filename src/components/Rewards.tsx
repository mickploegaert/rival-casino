'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, fmt, x } from '@/lib/client';
import { levelOf } from '@/lib/levels';
import { gameBySlug } from '@/lib/games';
import { sfx } from '@/lib/sound';
import { useWallet } from './Wallet';
import { Icon, Btc } from './icons';
import { LevelBadge } from './Level';

type R = { rakeback: number; chestReady: boolean; chestIn: number; chest: number[] };
const ITEM = 132; // px per reel tile, keep in step with .reel-tile in globals.css
const SPINS = 40; // tiles the reel runs past before it lands
const tier = (i: number) => ['c0', 'c0', 'c1', 'c1', 'c2', 'c3', 'c4', 'c5'][i];
const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; };

/** Daily chest (a reel you spin, like Rainbet's daily case) and rakeback, in one window. */
export function Rewards({ onClose }: { onClose: () => void }) {
  const { setBalance } = useWallet();
  const [r, setR] = useState<R | null>(null);
  const [err, setErr] = useState('');
  const [reel, setReel] = useState<number[]>([]);
  const [offset, setOffset] = useState(0);
  const [won, setWon] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const load = useCallback(() => api<R>('/api/rewards').then(setR).catch(e => setErr((e as Error).message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !spinning && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, spinning]);
  // A shuffled strip so the reel looks random before and after the spin; the prize tile is set when the server answers.
  useEffect(() => { if (r && !reel.length) setReel(Array.from({ length: SPINS + 6 }, (_, k) => [0, 1, 0, 2, 1, 3, 0, 4, 1, 5, 2, 6, 0, 7][k % 14])); }, [r, reel.length]);

  async function spin() {
    setErr('');
    try {
      const res = await api<{ index: number; amount: number; balance: number }>('/api/rewards', { what: 'chest' });
      setReel(t => t.map((v, k) => (k === SPINS ? res.index : v)));
      setSpinning(true);
      requestAnimationFrame(() => setOffset(SPINS * ITEM + Math.round((Math.random() - 0.5) * ITEM * 0.6)));
      let k = 0; const tick = setInterval(() => { sfx.chip(); if (++k > 22) clearInterval(tick); }, 190);
      setTimeout(() => { setSpinning(false); setWon(res.amount); setBalance(res.balance); sfx.cashout(); load(); }, 5200);
    } catch (e) { setErr((e as Error).message); }
  }
  async function rake() {
    setErr('');
    try { const res = await api<{ amount: number; balance: number }>('/api/rewards', { what: 'rakeback' }); setBalance(res.balance); sfx.cashout(); load(); }
    catch (e) { setErr((e as Error).message); }
  }

  return createPortal( // the topbar's backdrop-filter would otherwise clip a fixed overlay
    <div className="scrim" onClick={() => !spinning && onClose()}>
      <div className="dialog rewards" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="rw-title">
        <div className="rw-head"><h2 id="rw-title"><Icon name="gift" size={20} />Rewards</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close" disabled={spinning}><Icon name="close" size={18} /></button></div>
        <section className="rw-chest">
          <div className="rw-row"><b>Daily chest</b><span className="mut small">{r?.chestReady ? 'Ready to open' : r ? `Next chest in ${hms(r.chestIn)}` : ''}</span></div>
          <div className="reel" aria-hidden="true">
            <div className="reel-strip" style={{ transform: `translateX(${-ITEM / 2 - offset}px)`, transition: offset ? 'transform 5s cubic-bezier(.08,.6,.12,1)' : 'none' }}>
              {r && reel.map((i, k) => <div key={k} className={`reel-tile ${tier(i)} ${won !== null && k === SPINS ? 'hit' : ''}`}><Btc size={22} /><b>${r.chest[i].toLocaleString('en-US')}</b></div>)}
            </div>
            <i className="reel-mark" />
          </div>
          {won !== null ? <p className="rw-won" role="status">You won <b>${fmt(won)}</b></p> : (
            <button type="button" className="rv-btn big-btn" disabled={!r?.chestReady || spinning} onClick={spin}>{spinning ? 'Spinning…' : r?.chestReady ? 'Open chest' : 'Opened today'}</button>
          )}
          {r && <p className="rw-odds mut small">Prizes: {r.chest.map(c => `$${c.toLocaleString('en-US')}`).join(' · ')}</p>}
        </section>
        <section className="rw-rake">
          <div><b>Rakeback</b><p className="mut small">0.5% of everything you wager, claim any time.</p></div>
          <button type="button" className="rv-btn" disabled={!r || r.rakeback < 1} onClick={rake}><Btc size={14} />Claim ${fmt(r?.rakeback ?? 0)}</button>
        </section>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </div>,
    document.body,
  );
}

type P = { name: string; levelUnits: number; avatar: string | null; joined: number; bets: number; wagered: number; wins: number; best: { game: string; payout: number; multiplier: number } | null; favourite: { game: string; n: number } | null };

/** Opens the player card for a name from anywhere: chat, leaderboards, bet tables. */
export const showProfile = (name: string) => window.dispatchEvent(new CustomEvent('rv:profile', { detail: name }));

export function ProfileCard() {
  const [p, setP] = useState<P | null>(null);
  const [err, setErr] = useState('');
  const open = useRef('');
  useEffect(() => {
    const on = (e: Event) => {
      const name = (e as CustomEvent<string>).detail; open.current = name; setErr(''); setP(null);
      api<P>(`/api/profile?name=${encodeURIComponent(name)}`).then(v => open.current === name && setP(v)).catch(e => setErr((e as Error).message));
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (open.current = '', setP(null), setErr(''));
    window.addEventListener('rv:profile', on); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('rv:profile', on); window.removeEventListener('keydown', esc); };
  }, []);
  if (!p && !err) return null;
  const close = () => { open.current = ''; setP(null); setErr(''); };
  const l = p && levelOf(p.levelUnits);
  return (
    <div className="scrim" onClick={close}>
      <div className="dialog pcard" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={p ? `Player ${p.name}` : 'Player'}>
        <button type="button" className="icon-btn pcard-x" onClick={close} aria-label="Close"><Icon name="close" size={18} /></button>
        {err ? <p className="err">{err}</p> : p && l && (<>
          <div className="pcard-top">
            {p.avatar ? <img src={p.avatar} alt="" className="pcard-av" /> : <span className="pcard-av">{p.name[0]?.toUpperCase()}</span>}
            <div><h2>{p.name}</h2><p className="mut small"><LevelBadge level={l.level} color={l.color} /> {l.tier} · joined {new Date(p.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</p></div>
          </div>
          <div className="pcard-bar"><i style={{ width: `${Math.round(l.progress * 100)}%`, background: l.color }} /></div>
          <div className="pcard-stats">
            <div><small>Best win</small><b>{p.best ? <>${fmt(p.best.payout)}</> : '–'}</b><span className="mut small">{p.best ? `${x(p.best.multiplier)} on ${gameBySlug(p.best.game)?.name ?? p.best.game}` : 'No wins yet'}</span></div>
            <div><small>Favourite game</small><b>{p.favourite ? gameBySlug(p.favourite.game)?.name ?? p.favourite.game : '–'}</b><span className="mut small">{p.favourite ? `${p.favourite.n} bets` : ''}</span></div>
            <div><small>Bets</small><b>{p.bets.toLocaleString('en-US')}</b><span className="mut small">{p.wins.toLocaleString('en-US')} won</span></div>
            <div><small>Wagered</small><b>${fmt(p.wagered)}</b></div>
          </div>
        </>)}
      </div>
    </div>
  );
}

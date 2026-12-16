'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, fmt, x } from '@/lib/client';
import { levelOf, TIERS } from '@/lib/levels';
const levelColor = (l: number) => [...TIERS].reverse().find(t => l >= t.from)!.color;
import { gameBySlug } from '@/lib/games';
import { sfx } from '@/lib/sound';
import { useWallet } from './Wallet';
import { FriendActions } from './Friends';
import { Icon, Btc } from './icons';
import { LevelBadge } from './Level';

type Tier = { name: string; from: number; mult: number; look: string };
type R = {
  rakeback: number; chestReady: boolean; chestIn: number; chest: number[]; odds: number[]; streak: number; nextBonus: number; streakMax: number;
  tier: string; tierMult: number; look: string; tiers: Tier[];
  weekly: { in: number; prizes: number[]; odds: number[] };
  level: number; levelClaimed: number; levelReward: number; nextLevelReward: number;
};
type Phase = 'idle' | 'shake' | 'burst' | 'spin' | 'won';
type Tab = 'chest' | 'weekly' | 'level';
const ITEM = 132; // px per reel tile, keep in step with .reel-tile in globals.css
const SPINS = 40; // tiles the reel runs past before it lands
const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; };
const wait = (ms: number) => new Promise(res => setTimeout(res, ms));
const money = (c: number) => `$${c.toLocaleString('en-US')}`;
// Coins that fly out of the chest: fixed angles and distances, so every burst looks the same and lively.
const COINS = Array.from({ length: 14 }, (_, k) => ({ a: -160 + k * 10 + (k % 3) * 4, d: 90 + (k * 37) % 70, r: (k * 53) % 360 }));
// A strip that looks random: mostly small prizes, now and then a big one. The landing tile is set when the server answers.
const strip = (n: number) => Array.from({ length: SPINS + 6 }, (_, k) => [0, 1, 0, 2, 1, 3, 0, 4, 1, 5, 2, 6, 0, 7][k % 14] % n);

/** Rewards: the daily chest (its look and prizes grow with your tier), the weekly chest for a 7-day streak, and level-up rewards. */
export function Rewards({ onClose, tab: first = 'chest' }: { onClose: () => void; tab?: Tab }) {
  const { setBalance } = useWallet();
  const [r, setR] = useState<R | null>(null);
  const [tab, setTab] = useState<Tab>(first);
  const [err, setErr] = useState('');
  const [reel, setReel] = useState<number[]>([]);
  const [offset, setOffset] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [won, setWon] = useState<{ amount: number; base: number } | null>(null);
  const [paid, setPaid] = useState('');
  const busy = phase === 'shake' || phase === 'burst' || phase === 'spin';
  const load = useCallback(() => api<R>('/api/rewards').then(d => { setR(d); dispatchEvent(new Event('rv:refresh-notes')); }).catch(e => setErr((e as Error).message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, busy]);
  const prizes = r ? (tab === 'weekly' ? r.weekly.prizes : r.chest) : [];
  const odds = r ? (tab === 'weekly' ? r.weekly.odds : r.odds) : [];
  useEffect(() => { if (prizes.length) setReel(strip(prizes.length)); }, [tab, prizes.length]);
  const go = (t: Tab) => { setTab(t); setPaid(''); setWon(null); setPhase('idle'); setOffset(0); setErr(''); };

  async function open() {
    setErr('');
    try {
      const res = await api<{ index: number; amount: number; base: number; balance: number }>('/api/rewards', { what: tab });
      setReel(t => t.map((v, k) => (k === SPINS ? res.index : v)));
      setPhase('shake'); sfx.rattle(); await wait(260); sfx.rattle(); await wait(560);
      setPhase('burst'); sfx.chest(4); await wait(900);
      setPhase('spin');
      requestAnimationFrame(() => setOffset(SPINS * ITEM + Math.round((Math.random() - 0.5) * ITEM * 0.6)));
      for (let k = 0, t = 60; k < 26; k++, t *= 1.11) setTimeout(sfx.chip, (t - 60) * 4.2); // ticks slow down with the reel
      await wait(5200);
      setPhase('won'); setWon(res); setBalance(res.balance); sfx.cashout(); load();
    } catch (e) { setErr((e as Error).message); setPhase('idle'); }
  }
  async function claimLevel() {
    setErr('');
    try { const res = await api<{ amount: number; balance: number }>('/api/rewards', { what: 'level' }); setBalance(res.balance); setPaid(`+$${fmt(res.amount)}`); sfx.cashout(); load(); }
    catch (e) { setErr((e as Error).message); }
  }
  const streakDays = r ? Math.min(r.streakMax, r.chestReady ? r.streak + 1 : r.streak) : 0;
  const look = tab === 'weekly' ? 'gold' : r?.look ?? 'bronze';
  const ready = tab === 'weekly' ? r?.weekly.in === 0 : r?.chestReady;
  const label = busy ? 'Opening…' : ready ? `Open ${tab === 'weekly' ? 'weekly' : r?.tier.toLowerCase()} chest`
    : tab === 'weekly' ? `Unlocks in ${r?.weekly.in} day${r?.weekly.in === 1 ? '' : 's'}` : `Next chest in ${hms(r?.chestIn ?? 0)}`;
  const top = Math.max(...prizes, 1);

  return createPortal( // the topbar's backdrop-filter would otherwise clip a fixed overlay
    <div className="scrim" onClick={() => !busy && onClose()}>
      <div className="dialog rewards" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="rw-title">
        <div className="rw-head"><h2 id="rw-title"><Icon name="gift" size={20} />Rewards</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close" disabled={busy}><Icon name="close" size={18} /></button></div>
        <div className="seg rw-tabs" role="tablist">
          {([['chest', 'Daily chest', r?.chestReady], ['weekly', 'Weekly chest', r?.weekly.in === 0], ['level', 'Level up', (r?.levelReward ?? 0) > 0]] as const).map(([k, l, dot]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} disabled={busy} onClick={() => go(k)}>{l}{dot && <i className="rw-dot" aria-label="ready" />}</button>
          ))}
        </div>

        {tab !== 'level' && r && <section className={`rw-chest ph-${phase} look-${look}`}>
          <div className="rw-stage" aria-hidden="true">
            <div className="rw-rays" />
            <img className="rw-box" src={`/games/3d/chest-${look}${phase === 'idle' || phase === 'shake' ? '' : '-open'}.webp`} alt="" />
            {(phase === 'burst' || phase === 'spin') && <div className="rw-coins">{COINS.map((c, k) => <i key={k} style={{ '--a': `${c.a}deg`, '--d': `${c.d}px`, '--r': `${c.r}deg`, '--k': k } as React.CSSProperties} />)}</div>}
            <span className="rw-tier">{tab === 'weekly' ? 'Weekly' : `${r.tier} · ×${r.tierMult}`}</span>
          </div>
          <div className="reel" aria-hidden="true">
            <div className="reel-strip" style={{ transform: `translateX(${-ITEM / 2 - offset}px)`, transition: offset ? 'transform 5s cubic-bezier(.08,.6,.12,1)' : 'none' }}>
              {reel.map((i, k) => <div key={k} className={`reel-tile c${Math.min(5, Math.floor((i / (prizes.length - 1)) * 5.99))} ${phase === 'won' && k === SPINS ? 'hit' : ''}`}><Btc size={22} /><b>{money(prizes[i] ?? 0)}</b></div>)}
            </div>
            <i className="reel-mark" />
          </div>
          {won ? (
            <p className="rw-won" role="status">You won <b>${fmt(won.amount)}</b>{won.amount > won.base && <small> (${fmt(won.base)} + {Math.round((won.amount / won.base - 1) * 100)}% streak bonus)</small>}</p>
          ) : (
            <button type="button" className="rv-btn big-btn rw-open" disabled={!ready || busy} onClick={open}>{label}</button>
          )}
          <div className="rw-streak">
            <span className="mut small">Streak</span>
            <div className="rw-days">{Array.from({ length: r.streakMax }, (_, d) => <i key={d} className={d < streakDays ? 'on' : ''} title={`Day ${d + 1}: +${d * 10}%`}>{d + 1}</i>)}</div>
            <span className="small">{tab === 'weekly' ? '7 days in a row unlocks it' : <><b>+{Math.round((r.nextBonus - 1) * 100)}%</b> on {r.chestReady ? 'this' : 'the next'} chest</>}</span>
          </div>
          <details className="rw-odds">
            <summary>Prizes and chances</summary>
            <ul>{prizes.map((p, i) => <li key={i}><b>{money(p)}</b><i style={{ width: `${Math.max(2, (odds[i] / Math.max(...odds)) * 100)}%` }} /><span>{odds[i]}%</span></li>)}</ul>
          </details>
          {tab === 'chest' && <div className="rw-tiers" aria-label="Chest tiers">
            {r.tiers.filter((t, i, l) => i === 0 || t.look !== l[i - 1].look || t.name === r.tier || i === l.length - 1).map(t => (
              <div key={t.name} className={t.name === r.tier ? 'on' : ''} title={`${t.name} from level ${t.from}: prizes ×${t.mult}`}>
                <img src={`/games/3d/chest-${t.look}.webp`} alt="" /><b>{t.name}</b><small>×{t.mult} · lvl {t.from}+</small>
              </div>
            ))}
          </div>}
          {tab === 'weekly' && <p className="mut small rw-note">Top prize {money(top)}. Open the daily chest 7 days in a row, then claim this once a week.</p>}
        </section>}

        {tab === 'level' && r && <section className="rw-panel">
          <div className="rw-level"><LevelBadge level={r.level} color={levelColor(r.level)} /><div><b>Level {r.level} · {r.tier}</b><p className="mut small">Every new level pays its number × $100, once.</p></div></div>
          <div className="rw-claim"><span><small>Ready to claim</small><b>${fmt(r.levelReward)}</b></span>
            <button type="button" className="rv-btn" disabled={r.levelReward < 1} onClick={claimLevel}><Btc size={14} />{r.levelReward ? 'Claim' : 'Nothing yet'}</button></div>
          <p className="mut small">Next: level {r.level + 1} pays ${fmt(r.nextLevelReward)}. Levels grow with every bet and with daily missions. A higher tier also gives a bigger daily chest.</p>
          {paid && <p className="rw-won" role="status"><b>{paid}</b></p>}
        </section>}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </div>,
    document.body,
  );
}

/** Balance dropdown: rakeback (0.5% of everything you wager) to claim any time. */
export function RakebackMenu({ onClose }: { onClose: () => void }) {
  const { setBalance } = useWallet();
  const [amount, setAmount] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api<R>('/api/rewards').then(d => setAmount(d.rakeback)).catch(e => setMsg((e as Error).message)); }, []);
  async function claim() {
    try { const res = await api<{ amount: number; balance: number }>('/api/rewards', { what: 'rakeback' }); setBalance(res.balance); setAmount(0); setMsg(`+$${fmt(res.amount)} added`); sfx.cashout(); }
    catch (e) { setMsg((e as Error).message); }
  }
  return (
    <div className="rake-menu" role="dialog" aria-label="Rakeback" onClick={e => e.stopPropagation()}>
      <div className="rake-top"><b>Rakeback</b><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button></div>
      <p className="mut small">0.5% of everything you wager comes back to you.</p>
      <div className="rw-claim"><span><small>Ready to claim</small><b>{amount === null ? '…' : `$${fmt(amount)}`}</b></span>
        <button type="button" className="rv-btn" disabled={!amount || amount < 1} onClick={claim}><Btc size={14} />Claim</button></div>
      {msg && <p className="small rake-msg" role="status">{msg}</p>}
    </div>
  );
}

type P = { name: string; following: boolean; self: boolean; levelUnits: number; avatar: string | null; joined: number; bets: number; wagered: number; wins: number; best: { game: string; payout: number; multiplier: number } | null; favourite: { game: string; n: number } | null };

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
          {!p.self && <FriendActions key={p.name} name={p.name} following={p.following} />}
        </>)}
      </div>
    </div>
  );
}

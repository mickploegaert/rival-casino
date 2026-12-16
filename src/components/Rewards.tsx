'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, fmt, x } from '@/lib/client';
import { levelOf, TIERS } from '@/lib/levels';
const levelColor = (l: number) => [...TIERS].reverse().find(t => l >= t.from)!.color;
import { gameBySlug } from '@/lib/games';
import { sfx } from '@/lib/sound';
import { useWallet } from './Wallet';
import { Icon, Btc } from './icons';
import { LevelBadge } from './Level';

type R = {
  rakeback: number; chestReady: boolean; chestIn: number; chest: number[]; streak: number; nextBonus: number; streakMax: number;
  level: number; levelClaimed: number; levelReward: number; nextLevelReward: number;
};
type Phase = 'idle' | 'shake' | 'burst' | 'spin' | 'won';
const ITEM = 132; // px per reel tile, keep in step with .reel-tile in globals.css
const SPINS = 40; // tiles the reel runs past before it lands
const tier = (i: number) => ['c0', 'c0', 'c1', 'c1', 'c2', 'c3', 'c4', 'c5'][i];
const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; };
const wait = (ms: number) => new Promise(res => setTimeout(res, ms));
// Coins that fly out of the chest: fixed angles and distances, so every burst looks the same and lively.
const COINS = Array.from({ length: 14 }, (_, k) => ({ a: -160 + k * 10 + (k % 3) * 4, d: 90 + (k * 37) % 70, r: (k * 53) % 360 }));

/** Rewards: the daily chest (shakes, bursts open, then a reel spins like Rainbet's daily case), level-up rewards and rakeback. */
export function Rewards({ onClose }: { onClose: () => void }) {
  const { setBalance } = useWallet();
  const [r, setR] = useState<R | null>(null);
  const [tab, setTab] = useState<'chest' | 'level' | 'rake'>('chest');
  const [err, setErr] = useState('');
  const [reel, setReel] = useState<number[]>([]);
  const [offset, setOffset] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [won, setWon] = useState<{ amount: number; base: number; streak: number } | null>(null);
  const [paid, setPaid] = useState<string>('');
  const busy = phase === 'shake' || phase === 'burst' || phase === 'spin';
  const load = useCallback(() => api<R>('/api/rewards').then(setR).catch(e => setErr((e as Error).message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, busy]);
  // A mixed strip so the reel looks random before and after the spin; the prize tile is set when the server answers.
  useEffect(() => { if (r && !reel.length) setReel(Array.from({ length: SPINS + 6 }, (_, k) => [0, 1, 0, 2, 1, 3, 0, 4, 1, 5, 2, 6, 0, 7][k % 14])); }, [r, reel.length]);

  async function open() {
    setErr('');
    try {
      const res = await api<{ index: number; amount: number; base: number; streak: number; balance: number }>('/api/rewards', { what: 'chest' });
      setReel(t => t.map((v, k) => (k === SPINS ? res.index : v)));
      setPhase('shake'); sfx.rattle(); await wait(260); sfx.rattle(); await wait(560);
      setPhase('burst'); sfx.chest(4); await wait(900);
      setPhase('spin');
      requestAnimationFrame(() => setOffset(SPINS * ITEM + Math.round((Math.random() - 0.5) * ITEM * 0.6)));
      // ticks slow down with the reel
      for (let k = 0, t = 60; k < 26; k++, t *= 1.11) setTimeout(sfx.chip, (t - 60) * 4.2);
      await wait(5200);
      setPhase('won'); setWon(res); setBalance(res.balance); sfx.cashout(); load();
    } catch (e) { setErr((e as Error).message); setPhase('idle'); }
  }
  async function claim(what: 'rakeback' | 'level') {
    setErr('');
    try { const res = await api<{ amount: number; balance: number }>('/api/rewards', { what }); setBalance(res.balance); setPaid(`+$${fmt(res.amount)}`); sfx.cashout(); load(); }
    catch (e) { setErr((e as Error).message); }
  }
  const streakDays = r ? Math.min(r.streakMax, r.chestReady ? r.streak + 1 : r.streak) : 0;

  return createPortal( // the topbar's backdrop-filter would otherwise clip a fixed overlay
    <div className="scrim" onClick={() => !busy && onClose()}>
      <div className="dialog rewards" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="rw-title">
        <div className="rw-head"><h2 id="rw-title"><Icon name="gift" size={20} />Rewards</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close" disabled={busy}><Icon name="close" size={18} /></button></div>
        <div className="seg rw-tabs" role="tablist">
          {([['chest', 'Daily chest', r?.chestReady], ['level', 'Level up', (r?.levelReward ?? 0) > 0], ['rake', 'Rakeback', (r?.rakeback ?? 0) > 0]] as const).map(([k, l, dot]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} disabled={busy} onClick={() => { setTab(k); setPaid(''); }}>{l}{dot && <i className="rw-dot" aria-label="ready" />}</button>
          ))}
        </div>

        {tab === 'chest' && <section className={`rw-chest ph-${phase}`}>
          <div className="rw-stage" aria-hidden="true">
            <div className="rw-rays" />
            <img className="rw-box" src={phase === 'idle' || phase === 'shake' ? '/games/3d/chest.webp' : '/games/3d/chest-open.webp'} alt="" />
            {(phase === 'burst' || phase === 'spin') && <div className="rw-coins">{COINS.map((c, k) => <i key={k} style={{ '--a': `${c.a}deg`, '--d': `${c.d}px`, '--r': `${c.r}deg`, '--k': k } as React.CSSProperties} />)}</div>}
          </div>
          <div className="reel" aria-hidden="true">
            <div className="reel-strip" style={{ transform: `translateX(${-ITEM / 2 - offset}px)`, transition: offset ? 'transform 5s cubic-bezier(.08,.6,.12,1)' : 'none' }}>
              {r && reel.map((i, k) => <div key={k} className={`reel-tile ${tier(i)} ${phase === 'won' && k === SPINS ? 'hit' : ''}`}><Btc size={22} /><b>${r.chest[i].toLocaleString('en-US')}</b></div>)}
            </div>
            <i className="reel-mark" />
          </div>
          {won ? (
            <p className="rw-won" role="status">You won <b>${fmt(won.amount)}</b>{won.amount > won.base && <small> (${fmt(won.base)} + {Math.round((won.amount / won.base - 1) * 100)}% streak bonus)</small>}</p>
          ) : (
            <button type="button" className="rv-btn big-btn rw-open" disabled={!r?.chestReady || busy} onClick={open}>{busy ? 'Opening…' : r?.chestReady ? 'Open chest' : `Next chest in ${hms(r?.chestIn ?? 0)}`}</button>
          )}
          {r && <div className="rw-streak">
            <span className="mut small">Streak</span>
            <div className="rw-days">{Array.from({ length: r.streakMax }, (_, d) => <i key={d} className={d < streakDays ? 'on' : ''} title={`Day ${d + 1}: +${d * 10}%`}>{d + 1}</i>)}</div>
            <span className="small"><b>+{Math.round((r.nextBonus - 1) * 100)}%</b> on {r.chestReady ? 'this' : 'the next'} chest</span>
          </div>}
          {r && <p className="rw-odds mut small">Prizes: {r.chest.map(c => `$${c.toLocaleString('en-US')}`).join(' · ')}. Open it every day to grow your streak bonus (up to +60%).</p>}
        </section>}

        {tab === 'level' && r && <section className="rw-panel">
          <div className="rw-level"><LevelBadge level={r.level} color={levelColor(r.level)} /><div><b>Level {r.level}</b><p className="mut small">Every new level pays its number × $100, once.</p></div></div>
          <div className="rw-claim"><span><small>Ready to claim</small><b>${fmt(r.levelReward)}</b></span>
            <button type="button" className="rv-btn" disabled={r.levelReward < 1} onClick={() => claim('level')}><Btc size={14} />{r.levelReward ? 'Claim' : 'Nothing yet'}</button></div>
          <p className="mut small">Next: level {r.level + 1} pays ${fmt(r.nextLevelReward)}. Levels grow with every bet and with daily missions.</p>
          {paid && <p className="rw-won" role="status"><b>{paid}</b></p>}
        </section>}

        {tab === 'rake' && r && <section className="rw-panel">
          <div><b>Rakeback</b><p className="mut small">0.5% of everything you wager comes back to you. Claim it whenever you like.</p></div>
          <div className="rw-claim"><span><small>Ready to claim</small><b>${fmt(r.rakeback)}</b></span>
            <button type="button" className="rv-btn" disabled={r.rakeback < 1} onClick={() => claim('rakeback')}><Btc size={14} />{r.rakeback ? 'Claim' : 'Nothing yet'}</button></div>
          {paid && <p className="rw-won" role="status"><b>{paid}</b></p>}
        </section>}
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

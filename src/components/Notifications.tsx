'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, fmt } from '@/lib/client';
import { Icon } from './icons';

type N = { key: string; text: string; sub: string; img: string; go: string | (() => void) };
type Rw = { chestReady: boolean; weekly: { in: number }; levelReward: number; level: number };
type Ms = { list: { id: string; text: string; game: string | null; xp: number; need: number; have: number; claimed: boolean }[] };
const rewards = (tab: 'chest' | 'weekly' | 'level') => () => dispatchEvent(new CustomEvent('rv:rewards', { detail: tab }));

/** Bell in the navbar: what is ready for you (daily or weekly chest, level reward, finished missions). Checks every 30s and after bets. */
export function Notifications() {
  const [list, setList] = useState<N[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const load = () => Promise.all([api<Rw>('/api/rewards'), api<Ms>('/api/missions'), api<{ invites: { id: number; wager: number; name: string }[] }>('/api/friends').catch(() => ({ invites: [] }))]).then(([r, m, f]) => setList([
      ...f.invites.map(i => ({ key: `duel${i.id}`, text: `${i.name} challenged you`, sub: `$${fmt(i.wager)} duel · tap to accept`, img: '/games/duel.webp', go: '/games/duel' })),
      ...(r.chestReady ? [{ key: 'chest', text: 'Your daily chest is ready', sub: 'Spin it for free', img: '/games/3d/chest-gold.webp', go: rewards('chest') }] : []),
      ...(r.weekly.in === 0 ? [{ key: 'weekly', text: 'Weekly chest unlocked', sub: '7 days in a row: up to $250,000', img: '/games/3d/chest-gold-open.webp', go: rewards('weekly') }] : []),
      ...(r.levelReward > 0 ? [{ key: 'level', text: `Level reward: $${fmt(r.levelReward)}`, sub: `For reaching level ${r.level}`, img: '/brand/badge-gold.webp', go: rewards('level') }] : []),
      ...m.list.filter(x => x.have >= x.need && !x.claimed).map(x => ({ key: x.id, text: 'Mission complete', sub: `${x.text} · claim ${x.xp} XP`, img: x.game ? `/games/${x.game}.webp` : '/brand/badge-silver.webp', go: `/games/${x.game ?? 'dice'}#missions` })),
    ])).catch(() => {});
    const soon = () => { clearTimeout(t); t = setTimeout(load, 1500); };
    load();
    const iv = setInterval(load, 30_000);
    addEventListener('rival-result', soon);
    addEventListener('rv:refresh-notes', soon);
    return () => {
      clearInterval(iv); clearTimeout(t);
      window.removeEventListener('rival-result', soon);
      window.removeEventListener('rv:refresh-notes', soon);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const off = () => setOpen(false);
    document.addEventListener('click', off);
    return () => document.removeEventListener('click', off);
  }, [open]);
  return (
    <div className="notes">
      <button type="button" className={`icon-btn ${open ? 'on' : ''}`} aria-expanded={open} aria-label={`Notifications${list.length ? `, ${list.length} new` : ''}`} onClick={e => { e.stopPropagation(); setOpen(o => !o); }}>
        <Icon name="bell" />{list.length > 0 && <i className="notes-dot">{list.length}</i>}
      </button>
      {open && (
        <div className="notes-menu" role="menu" onClick={e => e.stopPropagation()}>
          <b className="notes-title">Notifications</b>
          {list.length ? list.map(n => {
            const body = <><img src={n.img} alt="" /><span><b>{n.text}</b><small>{n.sub}</small></span></>;
            return typeof n.go === 'string'
              ? <Link key={n.key} href={n.go} className="note" role="menuitem" onClick={() => setOpen(false)}>{body}</Link>
              : <button key={n.key} type="button" className="note" role="menuitem" onClick={() => { setOpen(false); (n.go as () => void)(); }}>{body}</button>;
          }) : <p className="mut small notes-empty">You are all caught up.</p>}
        </div>
      )}
    </div>
  );
}

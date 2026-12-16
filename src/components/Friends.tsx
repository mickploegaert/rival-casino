'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, fmt, toUnits } from '@/lib/client';
import { useWallet } from './Wallet';
import { gameBySlug } from '@/lib/games';
import { levelOf } from '@/lib/levels';
import { LevelBadge } from './Level';
import { showProfile } from './Rewards';

export type Friend = { name: string; avatar: string | null; lvl: number; game: string | null; last: number | null; online: boolean };
type Invite = { id: number; wager: number; name: string };

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60_000); return m < 1 ? 'now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

/** Sidebar list of the players you follow: online dot, what they last played, and private duels waiting for you. */
export function FriendsList() {
  const [d, setD] = useState<{ friends: Friend[]; invites: Invite[] } | null>(null);
  useEffect(() => {
    const load = () => api<{ friends: Friend[]; invites: Invite[] }>('/api/friends').then(setD).catch(() => setD(null));
    load();
    const t = setInterval(load, 30_000);
    addEventListener('rv:friends', load);
    return () => { clearInterval(t); removeEventListener('rv:friends', load); };
  }, []);
  if (!d || (!d.friends.length && !d.invites.length)) return null;
  return (
    <div className="side-group friends">
      <p className="side-title">Friends</p>
      {d.invites.map(i => (
        <Link key={i.id} href="/games/duel" className="side-link friend-invite"><span className="fr-dot duel" /><span><b>{i.name}</b> challenged you<small>${fmt(i.wager)} duel · accept</small></span></Link>
      ))}
      {d.friends.slice(0, 8).map(f => (
        <button key={f.name} type="button" className="side-link friend" onClick={() => showProfile(f.name)}>
          <span className="fr-av">{f.avatar ? <img src={f.avatar} alt="" /> : f.name[0]?.toUpperCase()}<i className={f.online ? 'on' : ''} /></span>
          <span><b>{f.name}</b><small>{f.game ? `${f.online ? 'Playing' : 'Played'} ${gameBySlug(f.game)?.name ?? f.game}${f.online ? '' : ` · ${ago(f.last!)}`}` : 'No bets yet'}</small></span>
          <LevelBadge level={levelOf(f.lvl).level} color={levelOf(f.lvl).color} />
        </button>
      ))}
    </div>
  );
}

/** Follow and challenge buttons in the player card. */
export function FriendActions({ name, following }: { name: string; following: boolean }) {
  const [on, setOn] = useState(following);
  const [wager, setWager] = useState('10.00');
  const [msg, setMsg] = useState('');
  const { me, setBalance } = useWallet();
  const toggle = async () => {
    try { const r = await api<{ following: boolean }>('/api/friends', { action: on ? 'unfollow' : 'follow', name }); setOn(r.following); dispatchEvent(new Event('rv:friends')); }
    catch (e) { setMsg((e as Error).message); }
  };
  const challenge = async () => {
    try {
      const r = await api<{ balance: number }>('/api/duels', { action: 'create', wager: toUnits(wager) || 0, to: name });
      setBalance(r.balance);
      setMsg(`Challenge sent. ${name} sees it in Duels and in their sidebar.`);
    } catch (e) { setMsg((e as Error).message); }
  };
  if (!me) return null;
  return (
    <div className="pcard-actions">
      <button type="button" className={`rv-btn ${on ? 'ghost' : ''}`} onClick={toggle}>{on ? 'Following ✓' : 'Follow'}</button>
      <span className="pcard-duel">
        <input inputMode="decimal" value={wager} aria-label="Duel stake" onChange={e => setWager(e.target.value.replace(/[^0-9.]/g, ''))} />
        <button type="button" className="rv-btn" onClick={challenge}>Challenge to a duel</button>
      </span>
      {msg && <p className="small mut" style={{ margin: 0, gridColumn: '1 / -1' }}>{msg}</p>}
    </div>
  );
}

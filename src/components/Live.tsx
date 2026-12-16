'use client';
import { useEffect, useState } from 'react';
import { showProfile } from './Rewards';
import { LevelBadge } from './Level';
import { levelOf } from '@/lib/levels';
import { api, fmt, x } from '@/lib/client';
import { gameBySlug, artOf } from '@/lib/games';

type Bet = { id: number; game: string; wager: number; payout: number; multiplier: number; name: string; created_at: number; lvl?: number };
type Leader = { name: string; best: number; bets: number; lvl: number };
const Badge = ({ lvl }: { lvl?: number }) => (lvl === undefined ? null : <LevelBadge level={levelOf(lvl).level} color={levelOf(lvl).color} />);

function usePoll<T>(url: string, ms: number, initial: T) {
  const [data, setData] = useState<T>(initial);
  useEffect(() => {
    let on = true;
    const load = () => api<T>(url).then(d => on && setData(d)).catch(() => {});
    load();
    const t = setInterval(load, ms);
    return () => { on = false; clearInterval(t); };
  }, [url, ms]);
  return data;
}

export function LeaderList({ limit = 10 }: { limit?: number }) {
  const { leaders } = usePoll<{ leaders: Leader[] }>('/api/bets', 6000, { leaders: [] });
  if (!leaders.length) return <p className="empty">No winners yet this week. The first win puts you on the board.</p>;
  return <div>{leaders.slice(0, limit).map((l, i) => (
    <div className="list-row" key={l.name}><span className="n">{i + 1}</span><span><Badge lvl={l.lvl} /><button type="button" className="name-link" onClick={() => showProfile(l.name)}>{l.name}</button> <span className="mut small">· {l.bets} wins</span></span><span className="v">{x(l.best)}</span></div>
  ))}</div>;
}

function BetTable({ url, game }: { url: string; game?: string }) {
  const { bets: all } = usePoll<{ bets: Bet[] }>(url, 4000, { bets: [] });
  const bets = game ? all.filter(b => b.game === game) : all;
  if (!bets.length) return <p className="empty">Nothing here yet. Bets appear the moment they settle.</p>;
  return (
    <div className="scroll">
      <table className="bet-table">
        <thead><tr><th>Game</th><th>User</th><th>Time</th><th className="r">Bet amount</th><th className="r">Multiplier</th><th className="r">Payout</th></tr></thead>
        <tbody>{bets.slice(0, 15).map(b => (
          <tr key={b.id}>
            <td><span className="tg"><img src={artOf(b.game)} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />{gameBySlug(b.game)?.name ?? b.game}</span></td><td><Badge lvl={b.lvl} /><button type="button" className="name-link" onClick={() => showProfile(b.name)}>{b.name}</button></td>
            <td className="mut">{new Date(b.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
            <td className="r">{fmt(b.wager)}</td><td className="r">{x(b.multiplier)}</td>
            <td className={`r ${b.payout > b.wager ? 'win' : 'loss'}`}>{b.payout > b.wager ? '+' : ''}{fmt(b.payout - b.wager)}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

const TABS = [['mine', 'My bets'], ['all', 'All bets'], ['high', 'High rollers'], ['top', 'Top wins today'], ['race', 'Race leaderboard']] as const;
const URLS = { mine: '/api/bets?mine', all: '/api/bets', high: '/api/bets?high' };

/** Bet feed with tabs; on a game page `game` narrows My bets to that game. */
export function BetsBoard({ game }: { game?: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all');
  return (
    <div className="panel">
      <div className="tabs" role="tablist" style={{ marginBottom: 14 }}>
        {TABS.filter(([k]) => k !== 'top' || game).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'race' ? <LeaderList /> : <BetTable url={tab === 'top' ? `/api/missions?top=${game}` : URLS[tab]} game={tab === 'mine' ? game : undefined} />}
    </div>
  );
}

type OpenDuel = { id: number; wager: number; name: string };
export function OpenDuels() {
  const { open } = usePoll<{ open: OpenDuel[] }>('/api/duels', 5000, { open: [] });
  if (!open.length) return <p className="empty">No open challenges. <a href="/games/duel">Post one</a> and wait for a rival.</p>;
  return (
    <div className="duel-cards">
      {open.slice(0, 6).map(d => (
        <a key={d.id} href="/games/duel" className="rv-card duel-card" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className="avatar">{d.name[0].toUpperCase()}</span>
          <span className="who"><b>{d.name}</b><span>wants a duel</span></span>
          <b className="v" style={{ fontFamily: 'var(--rv-display)' }}>{fmt(d.wager)}</b>
        </a>
      ))}
    </div>
  );
}

/** Home: the latest wins on the site as game tiles with player and amount (as Rainbet's Live Wins); new ones slide in from the left. */
export function LiveWins() {
  const { bets } = usePoll<{ bets: Bet[] }>('/api/bets?wins', 4000, { bets: [] });
  if (!bets.length) return null;
  return (
    <section className="live-wins" aria-label="Live wins">
      <span className="lw-label"><i className="dot" />Live wins</span>
      <div className="lw-row">
        {bets.slice(0, 14).map(b => (
          <a key={b.id} className="lw-tile" href={`/games/${b.game}`} title={`${b.name} won $${fmt(b.payout)} on ${gameBySlug(b.game)?.name ?? b.game}`}>
            <img src={artOf(b.game)} alt="" />
            <span className="lw-who"><Badge lvl={b.lvl} /><button type="button" className="name-link" onClick={e => { e.preventDefault(); showProfile(b.name); }}>{b.name}</button></span>
            <b>${fmt(b.payout)}</b>
          </a>
        ))}
      </div>
    </section>
  );
}

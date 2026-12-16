'use client';
import { useEffect, useState } from 'react';
import { api, fmt, x } from '@/lib/client';
import { gameBySlug } from '@/lib/games';

type Bet = { id: number; game: string; wager: number; payout: number; multiplier: number; name: string; created_at: number };
type Leader = { name: string; best: number; bets: number };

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
    <div className="list-row" key={l.name}><span className="n">{i + 1}</span><span>{l.name} <span className="mut small">· {l.bets} wins</span></span><span className="v">{x(l.best)}</span></div>
  ))}</div>;
}

function BetTable({ url }: { url: string }) {
  const { bets } = usePoll<{ bets: Bet[] }>(url, 4000, { bets: [] });
  if (!bets.length) return <p className="empty">Nothing here yet. Bets appear the moment they settle.</p>;
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>Game</th><th>Player</th><th>Time</th><th>Bet</th><th>Multiplier</th><th>Payout</th></tr></thead>
        <tbody>{bets.map(b => (
          <tr key={b.id}>
            <td>{gameBySlug(b.game)?.name ?? b.game}</td><td>{b.name}</td>
            <td className="mut">{new Date(b.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
            <td>{fmt(b.wager)}</td><td>{x(b.multiplier)}</td>
            <td className={b.payout > b.wager ? 'win' : ''}>{b.payout > b.wager ? '+' : ''}{fmt(b.payout - b.wager)}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

export function BetsBoard() {
  const [tab, setTab] = useState<'all' | 'big' | 'race'>('all');
  return (
    <div className="panel">
      <div className="tabs" role="tablist" style={{ marginBottom: 14 }}>
        {([['all', 'All bets'], ['big', 'Big wins'], ['race', 'Ladder race']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'race' ? <LeaderList /> : <BetTable url={tab === 'big' ? '/api/bets?big' : '/api/bets'} />}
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

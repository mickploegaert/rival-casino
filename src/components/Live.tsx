'use client';
import { useEffect, useState } from 'react';
import { api, fmt, x } from '@/lib/client';
import { gameBySlug } from '@/lib/games';

type Bet = { id: number; game: string; wager: number; payout: number; multiplier: number; name: string };
type Leader = { name: string; best: number; bets: number };

export function useLobby() {
  const [data, setData] = useState<{ bets: Bet[]; leaders: Leader[] }>({ bets: [], leaders: [] });
  useEffect(() => {
    let on = true;
    const load = () => api('/api/bets').then(d => on && setData(d)).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => { on = false; clearInterval(t); };
  }, []);
  return data;
}

export function Leaders() {
  const { leaders } = useLobby();
  return (
    <div className="panel">
      <h3>Ladder race · this week</h3>
      <p className="mut small">Ranked by best multiplier hit, not by credits staked.</p>
      {leaders.length === 0 && <p className="mut small">No winners yet this week. Be the first on the board.</p>}
      {leaders.map((l, i) => (
        <div className="list-row" key={l.name}><span className="n">{i + 1}</span><span>{l.name}</span><span className="v">{x(l.best)}</span></div>
      ))}
    </div>
  );
}

export function LiveBets() {
  const { bets } = useLobby();
  return (
    <div className="panel">
      <h3>Live bets</h3>
      {bets.length === 0 ? <p className="mut small">Bets from every player appear here as they happen.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>Game</th><th>Player</th><th>Bet</th><th>Multiplier</th><th>Payout</th></tr></thead>
            <tbody>{bets.map(b => (
              <tr key={b.id}>
                <td>{gameBySlug(b.game)?.name ?? b.game}</td><td>{b.name}</td><td>{fmt(b.wager)}</td>
                <td>{x(b.multiplier)}</td><td className={b.payout > b.wager ? 'win' : ''}>{fmt(b.payout)}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

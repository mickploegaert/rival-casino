'use client';
import { useEffect, useState } from 'react';
import { api, fmt, x } from '@/lib/client';
import { gameBySlug } from '@/lib/games';
import { useWallet } from '@/components/Wallet';

type Bet = { id: number; game: string; wager: number; payout: number; multiplier: number; seed_hash: string; client_seed: string; nonce: number; created_at: number };

export default function History() {
  const { me, join } = useWallet();
  const [bets, setBets] = useState<Bet[] | null>(null);
  useEffect(() => { if (me) api<{ bets: Bet[] }>('/api/bets?mine').then(d => setBets(d.bets)).catch(() => setBets([])); }, [me]);

  return (
    <div className="wrap page">
      <h1>My bets</h1>
      <p className="mut">Your last 50 bets with the seeds that decided them. Rotate your seed on the Fairness page to reveal the server seed and check any of them.</p>
      {me === null ? <button className="rv-btn" onClick={() => join()}>Play free to start a history</button> :
        bets?.length === 0 ? <p className="mut">No bets yet.</p> : (
          <div className="panel scroll">
            <table>
              <thead><tr><th>Time</th><th>Game</th><th>Bet</th><th>Multiplier</th><th>Payout</th><th>Nonce</th><th>Server seed hash</th><th>Client seed</th></tr></thead>
              <tbody>{(bets ?? []).map(b => (
                <tr key={b.id}>
                  <td>{new Date(b.created_at).toLocaleTimeString()}</td>
                  <td>{gameBySlug(b.game)?.name ?? b.game}</td>
                  <td>{fmt(b.wager)}</td>
                  <td>{x(b.multiplier)}</td>
                  <td className={b.payout > b.wager ? 'win' : ''}>{fmt(b.payout)}</td>
                  <td>{b.nonce}</td>
                  <td className="code">{b.seed_hash.slice(0, 16)}…</td>
                  <td className="code">{b.client_seed}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}

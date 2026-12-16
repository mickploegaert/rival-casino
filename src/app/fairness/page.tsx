'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useWallet } from '@/components/Wallet';
import { GAMES } from '@/lib/games';

type Seed = { seed: string; hash: string; revealed_at: number };

export default function Fairness() {
  const { me, reload, join } = useWallet();
  const [seeds, setSeeds] = useState<Seed[]>([]);
  const [client, setClient] = useState('');
  const [msg, setMsg] = useState('');
  const [v, setV] = useState({ game: 'dice', serverSeed: '', clientSeed: '', nonce: '0', mines: '3', rows: '8', risk: 'medium', doors: '4' });
  const [out, setOut] = useState('');

  useEffect(() => { if (me) api<{ seeds: Seed[] }>('/api/seeds').then(d => setSeeds(d.seeds)).catch(() => {}); }, [me]);

  async function rotate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/seeds', { clientSeed: client });
      await reload();
      setSeeds((await api<{ seeds: Seed[] }>('/api/seeds')).seeds);
      setClient('');
      setMsg('New seed pair active. Your previous server seed is revealed below.');
    } catch (err) { setMsg((err as Error).message); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    try { setOut(JSON.stringify(await api('/api/verify', { ...v, nonce: Number(v.nonce), mines: Number(v.mines), rows: Number(v.rows), doors: Number(v.doors) }), null, 2)); }
    catch (err) { setOut((err as Error).message); }
  }
  const field = (k: keyof typeof v) => ({ id: `v-${k}`, value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value }) });

  return (
    <div className="wrap page">
      <h1>Provably fair</h1>
      <p className="mut" style={{ maxWidth: '66ch' }}>Every result is fixed before you bet by three inputs. You see a fingerprint of the server's secret first, so RIVAL cannot change it after seeing your bet.</p>
      <div className="cards">
        <div className="panel">
          <h3>How a result is made</h3>
          <ol className="steps">
            <li><span>RIVAL picks a secret <b>server seed</b> and shows you its SHA-256 hash.</span></li>
            <li><span>You choose a <b>client seed</b>. A <b>nonce</b> counts your bets: 0, 1, 2…</span></li>
            <li><span>HMAC-SHA256(server seed, client seed:nonce:round) gives the random numbers each game turns into a roll, a crash point or a board.</span></li>
            <li><span>Rotate your seeds and the old server seed is revealed. Hash it, compare, and recompute any bet below.</span></li>
            <li><span>Shared Crash rounds use one seed per round, hashed before bets close and revealed at the crash, with the public client seed <code>rival-crash</code> and the round number as nonce.</span></li>
          </ol>
        </div>
        <div className="panel">
          <h3>Your active seeds</h3>
          {!me ? <button className="rv-btn" onClick={() => join()}>Play free to get seeds</button> : <>
            <div className="kv"><label>Server seed hash</label><code>{me.seedHash}</code></div>
            <div className="kv"><label>Client seed</label><code>{me.clientSeed}</code></div>
            <div className="kv"><label>Next nonce</label><code>{me.nonce}</code></div>
            <form onSubmit={rotate}>
              <label htmlFor="new-client">New client seed (blank for random)</label>
              <div className="field-row"><input id="new-client" value={client} onChange={e => setClient(e.target.value)} maxLength={32} /><button className="rv-btn" style={{ minWidth: 0 }}>Rotate</button></div>
              {msg && <p className="small mut" role="status" style={{ marginTop: 8 }}>{msg}</p>}
            </form>
          </>}
        </div>
      </div>

      <h2 style={{ marginTop: 40 }}>Verify a bet</h2>
      <form className="panel" onSubmit={verify}>
        <div className="form-grid">
          <div><label htmlFor="v-game">Game</label><select {...field('game')}>{GAMES.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select></div>
          <div><label htmlFor="v-serverSeed">Server seed</label><input {...field('serverSeed')} /></div>
          {v.game !== 'crash' && <div><label htmlFor="v-clientSeed">Client seed</label><input {...field('clientSeed')} /></div>}
          <div><label htmlFor="v-nonce">{v.game === 'crash' ? 'Round number' : v.game === 'duel' ? 'Nonce (duel number for player duels)' : 'Nonce'}</label><input inputMode="numeric" {...field('nonce')} /></div>
          {v.game === 'mines' && <div><label htmlFor="v-mines">Mines</label><input inputMode="numeric" {...field('mines')} /></div>}
          {v.game === 'plinko' && <>
            <div><label htmlFor="v-rows">Rows</label><select {...field('rows')}><option>8</option><option>12</option><option>16</option></select></div>
            <div><label htmlFor="v-risk">Risk</label><select {...field('risk')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
          </>}
          {v.game === 'towers' && <div><label htmlFor="v-doors">Doors per floor</label><select {...field('doors')}><option value="4">4 (easy)</option><option value="3">3 (medium)</option><option value="2">2 (hard)</option></select></div>}
        </div>
        <button className="rv-btn">Recompute</button>
        {out && <pre>{out}</pre>}
      </form>

      {seeds.length > 0 && <>
        <h2 style={{ marginTop: 40 }}>Revealed server seeds</h2>
        <div className="panel scroll">
          <table>
            <thead><tr><th>Revealed</th><th>Server seed</th><th>Hash</th><th></th></tr></thead>
            <tbody>{seeds.map(s => (
              <tr key={s.hash}>
                <td>{new Date(s.revealed_at).toLocaleString()}</td>
                <td className="code">{s.seed.slice(0, 24)}…</td>
                <td className="code">{s.hash.slice(0, 16)}…</td>
                <td><button className="mini" type="button" onClick={() => setV({ ...v, serverSeed: s.seed })}>Use</button></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      </>}
    </div>
  );
}

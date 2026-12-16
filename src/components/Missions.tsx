'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { useWallet } from './Wallet';
import { artOf } from '@/lib/games';
import { sfx } from '@/lib/sound';

type M = { id: string; text: string; game: string | null; xp: number; need: number; have: number; claimed: boolean };

/** Today's three missions with progress; finished ones can be claimed for XP. */
export function Missions() {
  const { me, reload } = useWallet();
  const [data, setData] = useState<{ list: M[]; resetsIn: number }>({ list: [], resetsIn: 0 });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!me) return;
    const load = () => api<typeof data>('/api/missions').then(setData).catch(() => {});
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [me?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me || !data.list.length) return null;
  const h = Math.floor(data.resetsIn / 3_600_000), m = Math.floor((data.resetsIn % 3_600_000) / 60_000);
  async function get(id: string) {
    setErr('');
    try { setData(await api('/api/missions', { id })); sfx.win(); reload(); dispatchEvent(new Event('rv:refresh-notes')); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section className="panel missions" id="missions">
      <div className="missions-head"><h3>Daily missions</h3><span className="mut small">New in {h}h {m}m</span></div>
      <div className="missions-list">
        {data.list.map(x => {
          const done = x.have >= x.need;
          return (
            <div key={x.id} className={`mission ${done ? 'done' : ''} ${x.claimed ? 'claimed' : ''}`}>
              {x.game ? <Link href={`/games/${x.game}`}><img src={artOf(x.game)} alt="" /></Link> : <span className="mission-any">★</span>}
              <div className="mission-body">
                <b>{x.text}</b>
                <div className="mission-bar"><i style={{ width: `${(x.have / x.need) * 100}%` }} /></div>
                <small>{x.have} / {x.need} · +{x.xp} XP</small>
              </div>
              <button type="button" className="rv-btn" disabled={!done || x.claimed} onClick={() => get(x.id)}>{x.claimed ? 'Claimed' : done ? 'Claim' : `${Math.round((x.have / x.need) * 100)}%`}</button>
            </div>
          );
        })}
      </div>
      {err && <p className="err small">{err}</p>}
    </section>
  );
}

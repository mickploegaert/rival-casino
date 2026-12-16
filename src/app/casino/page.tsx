'use client';
import { useMemo, useState } from 'react';
import { useSlots, Poster, PosterSkeleton } from '@/components/SlotLobby';

export default function Casino() {
  const feed = useSlots();
  const [prov, setProv] = useState('All');
  const [q, setQ] = useState('');
  const providers = useMemo(() => {
    const n = new Map<string, number>();
    for (const g of feed?.games ?? []) n.set(g.provider, (n.get(g.provider) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }, [feed]);
  const shown = (feed?.games ?? []).filter(g => (prov === 'All' || g.provider === prov) && (!q || g.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="wrap lobby-page">
      <h1 className="sticker">RIVAL <span>Casino</span></h1>
      <p className="mut">Demo slots from the studios, through SlotsLaunch. They run on the studio&apos;s own play money and never touch your RIVAL credits.</p>
      <div className="casino-tools">
        <input type="search" placeholder="Search slots" aria-label="Search slots" value={q} onChange={e => setQ(e.target.value)} />
        <div className="chips" role="tablist" aria-label="Providers">
          {['All', ...providers.slice(0, 14)].map(p => <button key={p} type="button" role="tab" aria-selected={prov === p} className={`chip ${prov === p ? 'on' : ''}`} onClick={() => setProv(p)}>{p}</button>)}
        </div>
      </div>
      {feed?.error ? <div className="panel casino-empty"><h3>Demo slots could not load</h3><p className="mut">{feed.error}</p></div> : (
        <div className="poster-grid">
          {!feed ? Array.from({ length: 24 }, (_, i) => <PosterSkeleton key={i} />) : shown.slice(0, 300).map(g => <Poster key={g.id} g={g} />)}
        </div>
      )}
      {feed && !feed.error && <p className="small mut" style={{ marginTop: 16 }}>{shown.length.toLocaleString('en')} games{shown.length > 300 ? ', showing the first 300: search or pick a studio' : ''}.</p>}
    </div>
  );
}

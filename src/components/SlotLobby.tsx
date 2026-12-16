'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { Icon } from './icons';

export type SlotGame = { id: number; name: string; provider: string; thumb: string; type: string };
type Feed = { games: SlotGame[]; error?: string };

// One shared request per page load.
let pending: Promise<Feed> | null = null;
export function useSlots() {
  const [feed, setFeed] = useState<Feed | null>(null);
  useEffect(() => {
    pending ??= api<Feed>('/api/casino').catch(e => ({ games: [], error: (e as Error).message }));
    pending.then(f => setFeed({ ...f, games: [...f.games].sort((a, b) => (rank(a) < 0 ? 99 : rank(a)) - (rank(b) < 0 ? 99 : rank(b))) }));
  }, []);
  return feed;
}

/** Pinned to the front of every slot list. Matched by name, because SlotsLaunch game ids are only known once the catalogue loads. */
export const FEATURED_SLOTS = [
  "double mummy's jewels 1000", 'gates of olympus 1000', 'gates of olympus', 'sweet bonanza 1000', 'sweet bonanza', 'sugar rush 1000', 'sugar rush',
  'starlight princess 1000', 'starlight princess', 'the dog house megaways', 'the dog house', 'big bass bonanza', 'wolf gold', 'fruit party', 'zeus vs hades',
];
const norm = (n: string) => n.toLowerCase().replace(/[’`]/g, "'").trim();
/** Position in FEATURED_SLOTS (exact title first), or -1. Only Pragmatic Play titles count. */
const rank = (g: SlotGame) => /pragmatic/i.test(g.provider) || FEATURED_SLOTS[0] === norm(g.name) ? FEATURED_SLOTS.indexOf(norm(g.name)) : -1;
export const isFeatured = (g: SlotGame) => rank(g) >= 0;

export const FEATURED_PROVIDERS = ['Pragmatic Play', 'Nolimit City', 'Hacksaw Gaming', 'Evolution'];

export function Poster({ g }: { g: SlotGame }) {
  return (
    <Link href={`/casino/${g.id}?name=${encodeURIComponent(g.name)}`} className={`poster ${isFeatured(g) ? 'featured' : ''}`} title={g.name}>
      {isFeatured(g) && <span className="poster-flag">Featured</span>}
      {g.thumb ? <img src={g.thumb} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : null}
      <span className="poster-fallback">{g.name}</span>
      <span className="poster-provider">{g.provider}</span>
    </Link>
  );
}

export const PosterSkeleton = () => <div className="poster skeleton" aria-hidden="true" />;

/** Provider chips + scroll row (two rows on desktop) for the home page. */
export function SlotRows() {
  const feed = useSlots();
  const [prov, setProv] = useState('All');
  const row = useRef<HTMLDivElement>(null);
  const list = useMemo(() => (feed?.games ?? []).filter(g => prov === 'All' || g.provider.toLowerCase().includes(prov.split(' ')[0].toLowerCase())).slice(0, 40), [feed, prov]);
  const move = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="slots-section">
      <div className="section-head">
        <h2><Icon name="slots" size={22} />Slots from the studios</h2>
        <div className="row-ctrl"><button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="chips" role="tablist" aria-label="Providers">
        {['All', ...FEATURED_PROVIDERS].map(p => <button key={p} type="button" role="tab" aria-selected={prov === p} className={`chip ${prov === p ? 'on' : ''}`} onClick={() => setProv(p)}>{p}</button>)}
      </div>
      {feed?.error ? <p className="empty">Demo slots could not load: {feed.error}</p> : (
        <div className="poster-rows" ref={row}>
          {!feed ? Array.from({ length: 16 }, (_, i) => <PosterSkeleton key={i} />) : list.length ? list.map(g => <Poster key={g.id} g={g} />) : <p className="empty">No games from this studio in the catalogue.</p>}
        </div>
      )}
      <div className="center"><Link href="/casino" className="rv-btn ghost">To the Casino</Link></div>
    </section>
  );
}

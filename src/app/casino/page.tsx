'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Poster, CATEGORIES, sortedSlots, SLOTS } from '@/components/SlotLobby';
import { Icon } from '@/components/icons';
import { STUDIOS, studioOf, slotBySymbol, type SlotGame } from '@/lib/slots';
import { getFavs, getRecentSlots } from '@/lib/favorites';

const PAGE = 60;
const TABS = ['Lobby', 'Slots', 'New releases', 'Popular', 'Favourites'] as const;
type Tab = (typeof TABS)[number];
const SORTS: Record<string, (a: SlotGame, b: SlotGame) => number> = {
  Featured: () => 0, // sortedSlots() order
  Newest: (a, b) => b.date.localeCompare(a.date),
  'A to Z': (a, b) => a.n.localeCompare(b.n),
  'Highest RTP': (a, b) => b.rtp - a.rtp,
  'Biggest max win': (a, b) => b.max - a.max,
};
const popular = CATEGORIES.find(c => c[0] === 'Popular')![1];
const byNewest = () => [...SLOTS].sort(SORTS.Newest);

export default function Casino() {
  const [tab, setTab] = useState<Tab>('Lobby');
  const [q, setQ] = useState('');
  const [studio, setStudio] = useState('All providers');
  const [sort, setSort] = useState('Featured');
  const [limit, setLimit] = useState(PAGE);
  const [mine, setMine] = useState<{ recent: SlotGame[]; favs: SlotGame[] }>({ recent: [], favs: [] });
  useEffect(() => {
    const load = () => setMine({
      recent: getRecentSlots().map(slotBySymbol).filter(Boolean) as SlotGame[],
      favs: getFavs().filter(f => f.startsWith('slot:')).map(f => slotBySymbol(f.slice(5))).filter(Boolean) as SlotGame[],
    });
    load(); addEventListener('rival-favs', load);
    return () => removeEventListener('rival-favs', load);
  }, []);
  const go = (t: Tab, s = 'All providers') => { setTab(t); setStudio(s); setLimit(PAGE); scrollTo({ top: 0, behavior: 'smooth' }); };

  // Typing a search on the Lobby jumps to the full list.
  const view: Tab = tab === 'Lobby' && q ? 'Slots' : tab;
  const shown = useMemo(() => {
    const base = view === 'New releases' ? byNewest().slice(0, 100) : view === 'Popular' ? sortedSlots().filter(popular) : view === 'Favourites' ? mine.favs : sortedSlots();
    const list = base.filter(g => (studio === 'All providers' || studioOf(g) === studio) && (!q || g.n.toLowerCase().includes(q.toLowerCase())));
    return sort === 'Featured' ? list : [...list].sort(SORTS[sort]);
  }, [view, studio, q, sort, mine.favs]);

  return (
    <div className="wrap lobby-page casino-page">
      <h1 className="sticker">RIVAL <span>Casino</span></h1>
      <div className="casino-bar">
        <div className="casino-tabs" role="tablist" aria-label="Casino sections">
          {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={view === t} className={view === t ? 'on' : ''} onClick={() => { setQ(''); go(t); }}>{t}</button>)}
        </div>
        <label className="casino-search"><Icon name="search" size={18} /><input type="search" placeholder={`Search ${SLOTS.length} slots`} aria-label="Search slots" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} /></label>
      </div>

      <div className="provider-strip" role="group" aria-label="Providers">
        {view !== 'Lobby' && <button type="button" className={`prov-tile all ${studio === 'All providers' ? 'on' : ''}`} onClick={() => { setStudio('All providers'); setLimit(PAGE); }}>All providers</button>}
        {Object.entries(STUDIOS).map(([k, s]) => (
          <button key={k} type="button" className={`prov-tile ${studio === s ? 'on' : ''}`} aria-pressed={studio === s} onClick={() => view === 'Lobby' ? go('Slots', s) : (setStudio(s), setLimit(PAGE))}>
            <img className={`prov-${k}`} src={`/providers/${k}.svg`} alt={s} /><small>{SLOTS.filter(g => studioOf(g) === s).length} games</small>
          </button>
        ))}
      </div>
      {view === 'Lobby' ? (
        <>
          {mine.recent.length > 0 && <SlotRow title="Continue playing" icon="clock" games={mine.recent} />}
          {mine.favs.length > 0 && <SlotRow title="Favourites" icon="star" games={mine.favs} onAll={() => go('Favourites')} />}
          <SlotRow title="Popular" icon="race" games={sortedSlots().filter(popular).slice(0, 24)} onAll={() => go('Popular')} />
          <SlotRow title="New releases" icon="gift" games={byNewest().slice(0, 24)} onAll={() => go('New releases')} />
          {Object.values(STUDIOS).map(s => <SlotRow key={s} title={s} icon="slots" games={sortedSlots().filter(g => studioOf(g) === s).slice(0, 24)} onAll={() => go('Slots', s)} />)}
        </>
      ) : (
        <>
          <div className="casino-filters">
            <label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}>{Object.keys(SORTS).map(s => <option key={s}>{s}</option>)}</select></label>
            <span className="mut small">{shown.length} games</span>
          </div>
          {shown.length
            ? <div className="poster-grid">{shown.slice(0, limit).map(g => <Poster key={g.s} g={g} />)}</div>
            : <p className="empty">{view === 'Favourites' && !q ? 'No favourites yet. Open a slot and press "Add to favourites".' : `No slots match "${q}".`}</p>}
          {limit < shown.length && <div className="center"><button type="button" className="rv-btn ghost" onClick={() => setLimit(l => l + PAGE)}>Load more ({shown.length - limit} left)</button></div>}
        </>
      )}
      <p className="small mut center-text">Demo slots from Pragmatic Play, Nolimit City and Hacksaw Gaming with the studios&apos; own play money. Your RIVAL balance is not used. 18+.</p>
    </div>
  );
}

/** One horizontal row of slots with arrows and an optional "View all". */
function SlotRow({ title, icon, games, onAll }: { title: string; icon: string; games: SlotGame[]; onAll?: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const move = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section>
      <div className="section-head">
        <h2><Icon name={icon} size={20} />{title}</h2>
        <div className="row-ctrl">
          {onAll && <button type="button" className="view-all" onClick={onAll}>View all</button>}
          <button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button>
        </div>
      </div>
      <div className="slot-row" ref={row}>{games.map(g => <Poster key={g.s} g={g} />)}</div>
    </section>
  );
}

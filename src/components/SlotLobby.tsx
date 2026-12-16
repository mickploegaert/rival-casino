'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Icon } from './icons';
import { SLOTS, thumbOf, studioOf, type SlotGame } from '@/lib/slots';

export { SLOTS };

/** Pinned to the front, in this order. */
const FEATURED = ["Double Mummy's Jewels 1000", 'Gates of Olympus 1000', 'San Quentin xWays®', 'Sweet Bonanza 1000', 'Mental', 'Wanted Dead Or a Wild', 'Gates of Olympus', 'Tombstone R.I.P', 'Sweet Bonanza', 'Fire in the Hole 3', 'Le Bandit', 'Chaos Crew', 'Sugar Rush 1000', 'Duck Hunters', 'Starlight Princess 1000', 'Punk Rocker 2', 'The Dog House Megaways', 'Big Bass Bonanza', 'Zeus vs Hades - Gods of War 250'];
const rank = (g: SlotGame) => { const i = FEATURED.indexOf(g.n); return i < 0 ? 99 : i; };
const isFeatured = (g: SlotGame) => rank(g) < 99;

export const CATEGORIES: [string, (g: SlotGame) => boolean][] = [
  ['All', () => true],
  ['Popular', g => isFeatured(g) || !!g.tags?.some(t => t === 'flagship' || t === 'trending')],
  ['New', g => g.date >= '2026-09-01'],
  ['Nolimit City', g => g.p === 'nlc'],
  ['Hacksaw', g => g.p === 'hs'],
  ['Megaways', g => /megaways/i.test(g.n)],
  ['1000 series', g => /\b(1000|2500)\b/.test(g.n)],
  ['High volatility', g => g.vol >= 4],
  ['Classic', g => g.date < '2019-01-01'],
];
/** Featured first, then newest. */
export const sortedSlots = () => [...SLOTS].sort((a, b) => rank(a) - rank(b) || b.date.localeCompare(a.date));

export function Poster({ g }: { g: SlotGame }) {
  return (
    <Link href={`/casino/${g.s}`} className={`poster ${isFeatured(g) ? 'featured' : ''}`} title={g.n}>
      <img src={thumbOf(g)} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />
      <span className="poster-fallback">{g.n}</span>
      <span className="poster-hover"><span className="poster-play" aria-hidden="true">▶</span><b>{g.n}</b><small>{studioOf(g)}{g.rtp ? ` · ${g.rtp}% RTP` : ''}</small></span>
    </Link>
  );
}

/** Category chips + scroll row (two rows on desktop) for the home page. */
export function SlotRows() {
  const [cat, setCat] = useState('Popular');
  const row = useRef<HTMLDivElement>(null);
  const list = useMemo(() => sortedSlots().filter(CATEGORIES.find(c => c[0] === cat)![1]).slice(0, 40), [cat]);
  const move = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="slots-section sendoff">
      <div className="section-head">
        <h2><Icon name="slots" size={22} />Studio slots</h2>
        <div className="row-ctrl"><button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="chips" role="tablist" aria-label="Categories">
        {CATEGORIES.slice(1, 6).map(([c]) => <button key={c} type="button" role="tab" aria-selected={cat === c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="poster-rows" ref={row}>{list.map(g => <Poster key={g.s} g={g} />)}</div>
      <div className="sendoff-cta"><Link href="/casino" className="rv-btn">All {SLOTS.length.toLocaleString('en')} slots in the Casino</Link></div>
    </section>
  );
}

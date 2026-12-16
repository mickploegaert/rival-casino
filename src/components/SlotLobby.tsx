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
    <section className="slots-section">
      <div className="section-head">
        <h2><Icon name="slots" size={22} />Studio slots</h2>
        <div className="row-ctrl"><button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="chips" role="tablist" aria-label="Categories">
        {CATEGORIES.slice(1, 6).map(([c]) => <button key={c} type="button" role="tab" aria-selected={cat === c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="poster-rows" ref={row}>{list.map(g => <Poster key={g.s} g={g} />)}</div>
      <div className="center"><Link href="/casino" className="rv-btn ghost">All {SLOTS.length} slots</Link></div>
    </section>
  );
}

/** A crowd of supporters with swords and banners between two castle towers, drawn once from a fixed seed. */
function crowd() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const r = (n: number) => Math.round(n * 10) / 10;
  const rows = [[], []] as string[][], arms: string[] = [], blades: string[] = [], poles: string[] = [];
  const person = (x: number, h: number, row: number, scale: number) => {
    const top = 300 - h, sh = 22 * scale, hr = 12.5 * scale;
    rows[row].push(`M${r(x - sh - 6)} 300 C${r(x - sh - 4)} ${r(top + 52 * scale)} ${r(x - sh + 2)} ${r(top + 30 * scale)} ${r(x)} ${r(top + 28 * scale)} C${r(x + sh - 2)} ${r(top + 30 * scale)} ${r(x + sh + 4)} ${r(top + 52 * scale)} ${r(x + sh + 6)} 300 Z`);
    rows[row].push(`M${r(x + hr)} ${r(top + 14 * scale)} a${r(hr)} ${r(hr * 1.1)} 0 1 0 ${r(-2 * hr)} 0 a${r(hr)} ${r(hr * 1.1)} 0 1 0 ${r(2 * hr)} 0`);
    if (row === 0 && rnd() < 0.35) return; // some people just watch
    const side = rnd() < 0.5 ? -1 : 1, sx = x + side * (sh - 4), sy = top + 40 * scale;
    const ex = sx + side * (8 + rnd() * 8) * scale, ey = sy - 30 * scale, hx = ex + side * (rnd() * 8 - 2) * scale, hy = ey - 30 * scale;
    arms.push(`M${r(sx)} ${r(sy)} Q${r(ex)} ${r(ey)} ${r(hx)} ${r(hy)}`);
    rows[row].push(`M${r(hx + 6 * scale)} ${r(hy)} a${r(6 * scale)} ${r(6 * scale)} 0 1 0 ${r(-12 * scale)} 0 a${r(6 * scale)} ${r(6 * scale)} 0 1 0 ${r(12 * scale)} 0`);
    const kind = rnd(), tip = side * (4 + rnd() * 10) * scale;
    if (kind < 0.5) { // sword with crossguard
      blades.push(`M${r(hx)} ${r(hy - 4)} L${r(hx + tip)} ${r(hy - 64 * scale)}`);
      rows[row].push(`M${r(hx - 11 * scale)} ${r(hy - 9 * scale)} h${r(22 * scale)} v${r(4 * scale)} h${r(-22 * scale)} Z`);
    } else if (kind < 0.8) { // pennant on a pole
      const py = hy - 78 * scale;
      poles.push(`M${r(hx)} ${r(hy + 10)} L${r(hx)} ${r(py)}`);
      rows[row].push(`M${r(hx)} ${r(py)} L${r(hx + side * 34 * scale)} ${r(py + 9 * scale)} L${r(hx)} ${r(py + 20 * scale)} Z`);
    }
  };
  for (let x = 120; x < 1090; x += 38 + rnd() * 18) person(x, 120 + rnd() * 30, 0, 0.85); // back row, a bit lower and smaller
  for (let x = 140; x < 1070; x += 44 + rnd() * 22) person(x + 14, 92 + rnd() * 30, 1, 1);
  const tower = (x: number, w: number, top: number) => {
    let d = `M${x} 300 V${top}`;
    for (let k = 0; k < 5; k++) { const cx = x + (k * w) / 5; d += ` H${r(cx)} V${top - 16} H${r(cx + w / 10)} V${top}`; }
    rows[1].push(`${d} H${x + w} V300 Z`);
  };
  tower(-10, 120, 40); tower(1090, 120, 60);
  return { back: rows[0].join(' '), front: rows[1].join(' '), arms: arms.join(' '), blades: blades.join(' '), poles: poles.join(' ') };
}
const CROWD = crowd();

/** Home bottom, as on Duel but our own: two rows of slots fading under a cheering castle crowd, one way on to the Casino. */
export function SlotSendoff() {
  const list = useMemo(() => sortedSlots().filter(CATEGORIES.find(c => c[0] === 'New')![1]).slice(0, 14), []);
  return (
    <section className="sendoff" aria-label="More in the Casino">
      <div className="sendoff-grid" aria-hidden="true">{list.map(g => <Poster key={g.s} g={g} />)}</div>
      <svg className="sendoff-crowd" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g className="back"><path d={CROWD.back} /></g>
        <path d={CROWD.front} />
        <path d={CROWD.arms} fill="none" strokeWidth="10" strokeLinecap="round" />
        <path d={CROWD.blades} fill="none" strokeWidth="4.5" strokeLinecap="round" />
        <path d={CROWD.poles} fill="none" strokeWidth="3" />
      </svg>
      <Link href="/casino" className="rv-btn sendoff-btn">To the Casino</Link>
    </section>
  );
}

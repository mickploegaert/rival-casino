'use client';
import { useRef } from 'react';
import Link from 'next/link';
import type { GameInfo } from '@/lib/games';
import { GameCard, FairCard } from './GameCard';
import { Icon } from './icons';
import { useStats } from './Stats';

/** Carousel: heading with chevron link, prev/next buttons, portrait tiles with live player counts. */
export function GameRow({ title, icon, games, href }: { title: string; icon: string; games: GameInfo[]; href: string }) {
  const row = useRef<HTMLDivElement>(null);
  const { playing } = useStats();
  const move = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section>
      <div className="section-head">
        <Link href={href} className="sec-link"><h2><Icon name={icon} size={22} />{title}<Icon name="chevron" size={18} /></h2></Link>
        <div className="row-ctrl"><button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="game-row" ref={row}>
        {games.map(g => <GameCard key={g.slug} g={g} playing={playing[g.slug] ?? 0} />)}
      </div>
    </section>
  );
}

/** Originals grid: five per row on desktop, the fairness tile last. */
export function GameGrid({ games }: { games: GameInfo[] }) {
  const { playing } = useStats();
  return <div className="game-grid originals-grid">{games.map(g => <GameCard key={g.slug} g={g} playing={playing[g.slug] ?? 0} />)}{games.length > 1 && <FairCard />}</div>;
}

'use client';
import Link from 'next/link';
import { Hero, HomeBackground } from '@/components/Hero';
import { GameCard } from '@/components/GameCard';
import { SearchBar } from '@/components/SearchBar';
import { useStats } from '@/components/Stats';
import { ORIGINALS, gameBySlug } from '@/lib/games';
import { BetsBoard, OpenDuels } from '@/components/Live';
import { Icon } from '@/components/icons';

// The featured game gets the big tile; the rest fill the grid beside and below it.
const FEATURED = 'blackjack';

export default function Home() {
  const { playing, online } = useStats();
  const total = ORIGINALS.reduce((t, g) => t + (playing[g.slug] ?? 0), 0);
  return (
    <div className="home-wrap">
      <HomeBackground />
      <Hero />
      <div className="stat-row">
        <Link href="/originals" className="stat-tile"><Icon name="originals" size={22} /><span><b>Originals</b><small><i className="dot" />{total} playing</small></span></Link>
        <Link href="/casino" className="stat-tile"><Icon name="slots" size={22} /><span><b>Casino</b><small>Demo slots</small></span></Link>
        <div className="stat-tile"><Icon name="users" size={22} /><span><b>Community</b><small><i className="dot" />{online} in chat</small></span></div>
        <SearchBar />
      </div>

      <section className="originals-board">
        <div className="section-head"><h2 className="sticker">RIVAL <span>Originals</span></h2><Link href="/originals" className="mut small">View all</Link></div>
        <div className="bento">
          <div className="bento-big"><GameCard g={gameBySlug(FEATURED)!} playing={playing[FEATURED] ?? 0} /></div>
          {ORIGINALS.filter(g => g.slug !== FEATURED).map(g => <GameCard key={g.slug} g={g} playing={playing[g.slug] ?? 0} />)}
          <Link href="/fairness" className="bento-fair"><Icon name="fair" size={28} /><b>Every result provable</b><span>Check any bet with your own seeds</span></Link>
        </div>
      </section>

      <div className="section-head"><h2><Icon name="duel" size={22} />Open duels</h2><Link href="/games/duel" className="mut small">All duels</Link></div>
      <OpenDuels />

      <div className="section-head"><h2><Icon name="bets" size={22} />Live bets</h2></div>
      <BetsBoard />
    </div>
  );
}

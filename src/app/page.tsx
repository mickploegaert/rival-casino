'use client';
import { Hero } from '@/components/Hero';
import { GameRow, GameGrid } from '@/components/GameRow';
import { SearchBar } from '@/components/SearchBar';
import { useStats } from '@/components/Stats';
import { ORIGINALS, SLOT_GAMES } from '@/lib/games';
import { BetsBoard, OpenDuels } from '@/components/Live';
import { Icon } from '@/components/icons';
import Link from 'next/link';

export default function Home() {
  const { playing, online } = useStats();
  const sum = (games: typeof ORIGINALS) => games.reduce((t, g) => t + (playing[g.slug] ?? 0), 0);
  return (
    <div className="home-wrap">
      <Hero />
      <div className="stat-row">
        <Link href="/originals" className="stat-tile"><Icon name="lobby" size={22} /><span><b>Originals</b><small><i className="dot" />{sum(ORIGINALS)} playing</small></span></Link>
        <Link href="/slots" className="stat-tile"><Icon name="slots" size={22} /><span><b>Slots</b><small><i className="dot" />{sum(SLOT_GAMES)} playing</small></span></Link>
        <div className="stat-tile"><Icon name="users" size={22} /><span><b>Community</b><small><i className="dot" />{online} in chat</small></span></div>
        <SearchBar />
      </div>

      <div className="section-head"><h2 className="sticker">RIVAL <span>Originals</span></h2><Link href="/originals" className="mut small">View all</Link></div>
      <GameGrid games={ORIGINALS.slice(0, 6)} />

      <GameRow title="RIVAL Slots" icon="slots" games={SLOT_GAMES} href="/slots" />

      <div className="section-head"><h2><Icon name="duel" size={22} />Open duels</h2><Link href="/games/duel" className="mut small">All duels</Link></div>
      <OpenDuels />

      <div className="section-head"><h2><Icon name="bets" size={22} />Live bets</h2></div>
      <BetsBoard />
    </div>
  );
}

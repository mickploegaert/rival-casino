'use client';
import { Hero, HomeBackground } from '@/components/Hero';
import { GameCard } from '@/components/GameCard';
import { SlotRows } from '@/components/SlotLobby';
import { useStats } from '@/components/Stats';
import { LiveWins } from '@/components/Live';
import { ORIGINALS } from '@/lib/games';

export default function Home() {
  const { playing } = useStats();
  return (
    <div className="home-wrap">
      <HomeBackground />
      <Hero />
      <LiveWins />
      <section className="originals-rise">
        <h2 className="wordmark">RIVAL <span>Originals</span></h2>
        <div className="game-grid originals-grid">
          {ORIGINALS.map(g => <GameCard key={g.slug} g={g} playing={playing[g.slug] ?? 0} />)}
        </div>
      </section>
      <SlotRows />
    </div>
  );
}

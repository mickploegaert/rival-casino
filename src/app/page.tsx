'use client';
import Link from 'next/link';
import { Hero, HomeBackground } from '@/components/Hero';
import { GameCard } from '@/components/GameCard';
import { SlotRows } from '@/components/SlotLobby';
import { useStats } from '@/components/Stats';
import { ORIGINALS } from '@/lib/games';

export default function Home() {
  const { playing } = useStats();
  return (
    <div className="home-wrap">
      <HomeBackground />
      <Hero />
      <section className="originals-rise">
        <h2 className="wordmark">RIVAL <span>Originals</span></h2>
        <div className="game-grid originals-grid">
          {ORIGINALS.map(g => <GameCard key={g.slug} g={g} playing={playing[g.slug] ?? 0} />)}
          <Link href="/fairness" className="card-wrap fair-card"><span className="game-card fair-inner"><b>Every result provable</b><small>Check any bet with your own seeds</small></span></Link>
        </div>
      </section>
      <SlotRows />
    </div>
  );
}

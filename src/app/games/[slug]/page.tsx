import { notFound } from 'next/navigation';
import { GAMES, gameBySlug } from '@/lib/games';
import { GameView } from '@/components/games/GameView';

export const generateStaticParams = () => GAMES.map(g => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: gameBySlug((await params).slug)?.name ?? 'Game' };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = gameBySlug((await params).slug);
  if (!g) notFound();
  return (
    <div className="wrap game-page">
      <div className="game-title">
        <img src="/brand/rival-mark.svg" alt="" width={22} height={24} />
        <h1>{g.name}</h1>
        <span className="mut small">RIVAL {g.kind === 'slot' ? 'Slot' : 'Original'} · {g.rtp}% RTP</span>
      </div>
      <GameView slug={g.slug} />
    </div>
  );
}

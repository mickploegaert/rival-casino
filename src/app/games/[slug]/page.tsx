import { notFound } from 'next/navigation';
import { GAMES, gameBySlug } from '@/lib/games';
import { GameFrame } from '@/components/GameFrame';

export const generateStaticParams = () => GAMES.map(g => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: gameBySlug((await params).slug)?.name ?? 'Game' };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = gameBySlug((await params).slug);
  if (!g) notFound();
  return <GameFrame slug={g.slug} />;
}

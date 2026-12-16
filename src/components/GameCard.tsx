import Link from 'next/link';
import type { GameInfo } from '@/lib/games';

export function GameCard({ g }: { g: GameInfo }) {
  return (
    <Link href={`/games/${g.slug}`} className="rv-card game-card" style={{ '--art': g.art } as React.CSSProperties}>
      {g.isNew && <span className="badge">New</span>}
      <b>{g.name}</b>
      <span>{g.line}</span>
    </Link>
  );
}

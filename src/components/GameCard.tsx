import Link from 'next/link';
import type { GameInfo } from '@/lib/games';
import { Icon } from './icons';

export function GameCard({ g }: { g: GameInfo }) {
  return (
    <Link href={`/games/${g.slug}`} className="rv-card game-card" style={{ '--art': g.art } as React.CSSProperties}>
      {g.isNew && <span className="badge">New</span>}
      <span className="gi"><Icon name={g.slug} size={22} /></span>
      <b>{g.name}</b>
      <span>{g.line}</span>
    </Link>
  );
}

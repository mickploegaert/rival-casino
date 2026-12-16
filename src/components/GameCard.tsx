import Link from 'next/link';
import type { GameInfo } from '@/lib/games';

/** Portrait card: art, colour glow on hover, honest RTP pill, optional live and player count. */
export function GameCard({ g, playing }: { g: GameInfo; playing?: number }) {
  return (
    <div className="card-wrap">
      <Link href={`/games/${g.slug}`} className="game-card" style={{ '--c': g.color } as React.CSSProperties}>
        <img src={`/games/${g.slug}.svg`} alt="" className="art" loading="lazy" />
        <span className="rtp">{g.rtp}% RTP</span>
        {g.live ? <span className="live-pill">LIVE</span> : g.isNew ? <span className="new-pill">NEW</span> : null}
        <span className="card-name"><b>{g.name}</b><small>RIVAL {g.kind === 'slot' ? 'Slots' : 'Originals'}</small></span>
      </Link>
      {playing !== undefined && <span className="playing"><i aria-hidden="true" />{playing} playing</span>}
    </div>
  );
}

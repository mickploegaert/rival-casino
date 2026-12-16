import Link from 'next/link';
import { artOf, POSTER_ART, type GameInfo } from '@/lib/games';

/** Portrait card: art, colour glow on hover, honest RTP pill, optional live and player count. */
export function GameCard({ g, playing }: { g: GameInfo; playing?: number }) {
  return (
    <div className="card-wrap">
      <Link href={`/games/${g.slug}`} className={`game-card ${POSTER_ART.has(g.slug) ? 'poster-art' : ''}`} style={{ '--c': g.color } as React.CSSProperties} aria-label={g.name}>
        <img src={artOf(g.slug)} alt="" className="art" loading="lazy" />
        <i className="tilt-sheen" aria-hidden="true" />
        <span className="rtp">{g.rtp}% RTP</span>
        {g.live ? <span className="live-pill">LIVE</span> : g.isNew ? <span className="new-pill">NEW</span> : null}
        <span className="card-name"><b>{g.name}</b><small>RIVAL Originals</small></span>
      </Link>
      {playing !== undefined && <span className="playing"><i aria-hidden="true" />{playing} playing</span>}
    </div>
  );
}

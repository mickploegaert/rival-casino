import Link from 'next/link';
import { GameRow } from '@/components/GameRow';
import { ORIGINALS, SLOT_GAMES } from '@/lib/games';
import { BetsBoard, OpenDuels } from '@/components/Live';
import { Icon } from '@/components/icons';

export default function Lobby() {
  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <p className="tag">Play. Compete. Repeat.</p>
          <h1>Seven Originals. Every result provable.</h1>
          <p>Shared Crash rounds, head-to-head duels and five more games, each decided by seeds you can check. Start with 10,000 free credits.</p>
          <div className="hero-cta">
            <Link href="/games/crash" className="rv-btn">Join the next Crash round</Link>
            <Link href="/games/duel" className="rv-btn ghost">Challenge a rival</Link>
          </div>
        </div>
        <img className="hero-emblem" src="/brand/rival-emblem.png" alt="RIVAL crossed blades emblem" />
      </section>

      <div className="strip">
        <div><Icon name="fair" size={24} /><span><b>Provably fair</b>Every result checkable with your own seeds.</span></div>
        <div><Icon name="race" size={24} /><span><b>Weekly ladder race</b>Ranked by your best multiplier, not by volume.</span></div>
        <div><Icon name="care" size={24} /><span><b>Free to play</b>Virtual credits with no cash value. 18+.</span></div>
      </div>

      <GameRow title="RIVAL Originals" icon="lobby" games={ORIGINALS} />

      <div className="section-head"><h2><Icon name="duel" size={22} />Open duels</h2><Link href="/games/duel" className="mut small">All duels</Link></div>
      <OpenDuels />

      <GameRow title="RIVAL Slots" icon="slots" games={SLOT_GAMES} />

      <div className="section-head"><h2><Icon name="bets" size={22} />Live</h2></div>
      <BetsBoard />
    </div>
  );
}

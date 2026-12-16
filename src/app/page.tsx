import Link from 'next/link';
import { GAMES } from '@/lib/games';
import { GameCard } from '@/components/GameCard';
import { Leaders, LiveBets } from '@/components/Live';

export default function Lobby() {
  return (
    <div className="wrap">
      <section className="hero">
        <div className="hero-main">
          <img className="ghost" src="/brand/rival-mark-mono.svg" alt="" style={{ filter: 'invert(1)' }} />
          <p className="tag">Play. Compete. Repeat.</p>
          <h1>Seven Originals. Every result provable.</h1>
          <p>Each outcome is fixed by seeds you can check before and after you play. Start with 10,000 free credits.</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/games/crash" className="rv-btn">Play Crash</Link>
            <Link href="/fairness" className="rv-btn ghost">How fairness works</Link>
          </div>
        </div>
        <Leaders />
      </section>

      <div className="section-head"><h2>RIVAL Originals</h2><span className="mut small">House edge 1% on every game</span></div>
      <div className="games">{GAMES.map(g => <GameCard key={g.slug} g={g} />)}</div>

      <div className="section-head"><h2>Happening now</h2></div>
      <div className="two">
        <LiveBets />
        <div className="panel providers">
          <span className="lock" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z" /></svg>
          </span>
          <div>
            <h3>Slots from licensed studios</h3>
            <p className="mut small" style={{ margin: 0 }}>Third-party slots arrive only through official agreements with the studios, once RIVAL is licensed. Until then, every game here is a RIVAL Original.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

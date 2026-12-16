'use client';
import { useRef } from 'react';
import { GAMES } from '@/lib/games';
import { GameCard } from './GameCard';
import { Icon } from './icons';

export function GameRow() {
  const row = useRef<HTMLDivElement>(null);
  const move = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <>
      <div className="section-head">
        <h2><Icon name="lobby" size={22} />RIVAL Originals</h2>
        <div className="row-ctrl"><button type="button" aria-label="Scroll left" onClick={() => move(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="game-row" ref={row} onKeyDown={e => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}>
        {GAMES.map(g => <GameCard key={g.slug} g={g} />)}
      </div>
    </>
  );
}

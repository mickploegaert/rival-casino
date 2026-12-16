import { GameGrid } from '@/components/GameRow';
import { SLOT_GAMES } from '@/lib/games';

export const metadata = { title: 'RIVAL Slots' };

export default function Slots() {
  return (
    <div className="wrap lobby-page">
      <h1 className="sticker">RIVAL <span>Slots</span></h1>
      <p className="mut">Three slots of our own, each returning 96.5% on average (house edge 3.5%). Studio slots need a licence and a signed agreement, so they are not here.</p>
      <GameGrid games={SLOT_GAMES} />
    </div>
  );
}

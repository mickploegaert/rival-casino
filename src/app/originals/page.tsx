import { GameGrid } from '@/components/GameRow';
import { ORIGINALS } from '@/lib/games';
import { SearchBar } from '@/components/SearchBar';

export const metadata = { title: 'RIVAL Originals' };

export default function Originals() {
  return (
    <div className="wrap lobby-page">
      <h1 className="sticker">RIVAL <span>Originals</span></h1>
      <p className="mut">Our own games. Every result comes from your seeds and can be checked on the fairness page. Each returns 99% on average; the house edge is 1%.</p>
      <div style={{ maxWidth: 520, marginBottom: 20 }}><SearchBar /></div>
      <GameGrid games={ORIGINALS} />
    </div>
  );
}

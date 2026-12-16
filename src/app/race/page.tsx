import { LeaderList } from '@/components/Live';

export const metadata = { title: 'Ladder race' };

export default function Race() {
  return (
    <div className="wrap page">
      <h1>Ladder race</h1>
      <p className="mut" style={{ maxWidth: '60ch' }}>Every winning bet this week counts by the multiplier it hit, not by how much was staked. One brave 50× beats a thousand small bets. The board resets every 7 days on a rolling window.</p>
      <div className="panel" style={{ maxWidth: 720 }}><LeaderList /></div>
    </div>
  );
}

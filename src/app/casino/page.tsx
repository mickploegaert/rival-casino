import { Icon } from '@/components/icons';

export const metadata = { title: 'Casino' };

// shortcut: no provider is connected yet. Games will come from the SlotsLaunch demo API once its docs are in
// hand (keys are in .env.local); until then this page says so instead of showing fake tiles.
const PROVIDERS = ['Pragmatic Play', 'Nolimit City', 'Hacksaw Gaming', 'Push Gaming', 'Play\'n GO', 'Relax Gaming'];

export default function Casino() {
  return (
    <div className="wrap lobby-page">
      <h1 className="sticker">RIVAL <span>Casino</span></h1>
      <p className="mut">Demo slots from studios, played with the studio's own play money. They never touch your RIVAL credits.</p>
      <div className="chips" aria-label="Providers">{PROVIDERS.map(p => <span key={p} className="chip">{p}</span>)}</div>
      <div className="panel casino-empty">
        <Icon name="slots" size={32} />
        <h3>Demo slots are not connected yet</h3>
        <p className="mut">The slot lobby will load studio demo games here once the SlotsLaunch connection is set up.</p>
      </div>
    </div>
  );
}

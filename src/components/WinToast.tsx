'use client';
import { useEffect, useState } from 'react';
import { fmt } from '@/lib/client';
import { Btc } from './icons';
import { gameBySlug, artOf } from '@/lib/games';
import type { Win } from '@/lib/winToast';

/** Small win cards, bottom right; each fades after a few seconds. */
export function WinToasts() {
  const [wins, setWins] = useState<Win[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const w = (e as CustomEvent<Win>).detail;
      setWins(list => [...list.slice(-2), w]);
      setTimeout(() => setWins(list => list.filter(x => x.id !== w.id)), 3200);
    };
    addEventListener('rival-win', on);
    return () => removeEventListener('rival-win', on);
  }, []);
  return (
    <div className="win-toasts" aria-live="polite">
      {wins.map(w => (
        <div key={w.id} className="win-toast" style={{ '--gc': gameBySlug(w.game)?.color ?? '#9565FF' } as React.CSSProperties}>
          <img src={artOf(w.game)} alt="" />
          <b>{w.multiplier >= 100 ? Math.round(w.multiplier).toLocaleString('en') : w.multiplier.toFixed(2)}×</b>
          <span className="btc-amt"><Btc size={14} />+${fmt(w.payout)}</span>
          <small>{gameBySlug(w.game)?.name}</small>
        </div>
      ))}
    </div>
  );
}

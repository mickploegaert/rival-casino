'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt } from '@/lib/client';
import { Btc } from './icons';
import { gameBySlug, artOf } from '@/lib/games';
import type { Win } from '@/lib/winToast';

/** Every Original's win: the multiplier and payout card in the middle of the game screen (as on Stake). Off a game page, a small card bottom right. */
export function WinToasts() {
  const [wins, setWins] = useState<(Win & { stage: Element | null })[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const w = (e as CustomEvent<Win>).detail;
      const stage = document.querySelector('.game .stage');
      setWins(list => [...list.filter(x => x.stage !== stage || !stage).slice(-2), { ...w, stage }]); // one card per stage at a time
      setTimeout(() => setWins(list => list.filter(x => x.id !== w.id)), 2600);
    };
    addEventListener('rival-win', on);
    return () => removeEventListener('rival-win', on);
  }, []);
  const num = (m: number) => (m >= 100 ? Math.round(m).toLocaleString('en') : m.toFixed(2));
  return (<>
    {wins.filter(w => w.stage?.isConnected).map(w => createPortal(
      <div key={w.id} className="win-card" role="status"><b>{num(w.multiplier)}×</b><span><Btc size={16} />${fmt(w.payout)}</span></div>, w.stage!))}
    <div className="win-toasts" aria-live="polite">
      {wins.filter(w => !w.stage?.isConnected).map(w => (
        <div key={w.id} className="win-toast" style={{ '--gc': gameBySlug(w.game)?.color ?? '#9565FF' } as React.CSSProperties}>
          <img src={artOf(w.game)} alt="" />
          <b>{num(w.multiplier)}×</b>
          <span className="btc-amt"><Btc size={14} />+${fmt(w.payout)}</span>
          <small>{gameBySlug(w.game)?.name}</small>
        </div>
      ))}
    </div>
  </>);
}

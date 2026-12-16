'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt } from '@/lib/client';
import { Btc } from './icons';
import { gameBySlug, artOf } from '@/lib/games';
import type { Win, Result } from '@/lib/winToast';
import { Recent } from './games/kit';
import { sfx } from '@/lib/sound';

/** Every Original's win: the multiplier and payout card in the middle of the game screen (as on Stake). Off a game page, a small card bottom right. */
export function WinToasts() {
  const [wins, setWins] = useState<(Win & { stage: Element | null })[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const w = (e as CustomEvent<Win>).detail;
      const stage = document.querySelector('.game .stage');
      setWins(list => [...list.filter(x => x.stage !== stage || !stage).slice(-2), { ...w, stage }]); // one card per stage at a time
      if (!stage) setTimeout(() => setWins(list => list.filter(x => x.id !== w.id)), 2600); // on a game the card stays until the next bet (or a click)
    };
    const clear = () => setWins(list => list.filter(x => !x.stage));
    addEventListener('rival-win', on); addEventListener('rival-clear', clear);
    return () => { removeEventListener('rival-win', on); removeEventListener('rival-clear', clear); };
  }, []);
  const num = (m: number) => (m >= 100 ? Math.round(m).toLocaleString('en') : m.toFixed(2));
  return (<>
    {wins.filter(w => w.stage?.isConnected).map(w => createPortal(
      <div key={w.id} className={`win-card ${w.multiplier > 1 ? '' : 'push'}`} role="status" title="Click to close" onClick={() => setWins(list => list.filter(x => x.id !== w.id))}><b>{num(w.multiplier)}×</b><span><Btc size={16} />${fmt(w.payout)}</span></div>, w.stage!))}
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

/** The last 10 results of this game, top right of the board (Dice, Limbo and Bull Run draw their own; Crash shows its rounds). */
export function RecentStrip({ game }: { game: string }) {
  const [list, setList] = useState<Result[]>([]);
  const [stage, setStage] = useState<Element | null>(null);
  useEffect(() => {
    setList([]);
    const on = (e: Event) => { const r = (e as CustomEvent<Result>).detail; if (r.game !== game) return; setStage(document.querySelector('.game .stage')); setList(l => [r, ...l].slice(0, 10)); setTimeout(sfx.chip, 120); }; // a soft tick as the chip lands
    addEventListener('rival-result', on);
    return () => removeEventListener('rival-result', on);
  }, [game]);
  if (!stage?.isConnected || !list.length) return null;
  return createPortal(<div className="recent-band"><Recent items={list.map(r => ({ id: r.id, v: `${r.multiplier >= 100 ? Math.round(r.multiplier) : r.multiplier.toFixed(2)}×`, win: r.win, push: r.multiplier === 1 }))} /></div>, stage);
}

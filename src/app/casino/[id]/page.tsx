'use client';
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { sortedSlots, Poster } from '@/components/SlotLobby';
import { slotBySymbol, studioOf, thumbOf } from '@/lib/slots';
import { addRecentSlot } from '@/lib/favorites';
import { Follow } from '@/components/GameFrame';
import { Icon } from '@/components/icons';

const VOL = ['', 'Low', 'Medium-low', 'Medium', 'Medium-high', 'High'];
const AGE_KEY = 'rival-18';
const TIMEOUT = 25_000;

export default function SlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const g = slotBySymbol(id);
  const frame = useRef<HTMLDivElement>(null);
  const [adult, setAdult] = useState<boolean | null>(null); // null until localStorage is read
  const [state, setState] = useState<'loading' | 'ready' | 'slow'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { try { setAdult(localStorage.getItem(AGE_KEY) === '1'); } catch { setAdult(false); } }, []);
  useEffect(() => { if (g) { addRecentSlot(g.s); dispatchEvent(new Event('rival-favs')); } }, [g]);
  // A cross-origin iframe gives no error event, so "no load event after 25 s" counts as the studio not answering.
  useEffect(() => {
    if (!adult) return;
    setState('loading');
    const t = setTimeout(() => setState(s => (s === 'loading' ? 'slow' : s)), TIMEOUT);
    return () => clearTimeout(t);
  }, [adult, attempt, id]);
  if (!g) return <div className="wrap lobby-page"><h1>Slot not found</h1><Link href="/casino">Back to the Casino</Link></div>;
  const confirm18 = () => { try { localStorage.setItem(AGE_KEY, '1'); } catch {} setAdult(true); };
  const more = sortedSlots().filter(x => x.s !== g.s && studioOf(x) === studioOf(g)).slice(0, 12);
  return (
    <div className="game-page">
      <div className="game-title"><Link href="/casino" className="mut small">← Casino</Link><h1>{g.n}</h1><span className="tag">Demo · fun play only</span></div>
      <div className="slot-frame" ref={frame}>
        {adult && (
          // sandbox: the game runs in its own origin and cannot navigate or script RIVAL's page
          <iframe key={`${g.s}-${attempt}`} src={`/api/slots/${g.s}`} title={g.n} allow="fullscreen; autoplay" allowFullScreen className={state === 'ready' ? '' : 'loading'}
            sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups" referrerPolicy="no-referrer" onLoad={() => setState('ready')} />
        )}
        {adult === false && (
          <div className="slot-overlay">
            <img src={thumbOf(g)} alt="" />
            <h2>18+ only</h2>
            <p>This is a {studioOf(g)} demo with play money. You must be 18 or older to play casino games, also for free.</p>
            <div className="actions"><button type="button" className="rv-btn" onClick={confirm18}>I am 18 or older</button><Link href="/casino" className="rv-btn ghost">Leave</Link></div>
          </div>
        )}
        {adult && state === 'loading' && <div className="slot-overlay slot-loading" style={{ '--art': `url(${thumbOf(g)})` } as React.CSSProperties}><img src={thumbOf(g)} alt="" /><p>Loading {g.n}…</p><i className="load-bar" aria-hidden="true" /></div>}
        {adult && state === 'slow' && (
          <div className="slot-overlay">
            <img src={thumbOf(g)} alt="" />
            <h2>{studioOf(g)} is not answering</h2>
            <p>The studio&apos;s demo server did not respond. It may be busy or blocked on your network.</p>
            <div className="actions"><button type="button" className="rv-btn" onClick={() => setAttempt(a => a + 1)}>Try again</button><Link href="/casino" className="rv-btn ghost">Back to the Casino</Link></div>
          </div>
        )}
      </div>
      <div className="slot-bar">
        <span>{studioOf(g)}</span>{g.rtp > 0 && <span>RTP <b>{g.rtp}%</b></span>}<span>Volatility <b>{VOL[g.vol] || '–'}</b></span>{g.max > 0 && <span>Max win <b>{g.max.toLocaleString('en')}×</b></span>}
        <span className="grow" />
        <Follow slug={`slot:${g.s}`} />
        <button type="button" className="rv-btn ghost" onClick={() => frame.current?.requestFullscreen?.()}><Icon name="expand" size={16} />Full screen</button>
      </div>
      <p className="small mut">Demo game from {studioOf(g)} with the studio&apos;s play money. Your RIVAL balance is not used. 18+.</p>
      <section><div className="section-head"><h2>More from {studioOf(g)}</h2></div><div className="poster-grid">{more.map(x => <Poster key={x.s} g={x} />)}</div></section>
    </div>
  );
}

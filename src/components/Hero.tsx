'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useWallet } from './Wallet';

/**
 * Full-bleed key art behind the top bar: public/background.png, served as AVIF/WebP in two sizes
 * (see README "Swapping the hero artwork"). It drifts a little with the mouse and fades into the page.
 * The gradient on .home-bg shows while the image loads or if it fails.
 */
export function HomeBackground() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', String(e.clientX / innerWidth - 0.5));
        el.style.setProperty('--my', String(e.clientY / innerHeight - 0.5));
      });
    };
    addEventListener('pointermove', move);
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return <div className="home-bg" ref={ref} aria-hidden="true"><div className="home-img" /></div>;
}

export function Hero() {
  const { me, join } = useWallet();
  return (
    <section className="hero">
      <div className="hero-scrim" aria-hidden="true" />
      <h1>Play. Compete.<br /><span>Repeat.</span></h1>
      <p>Provably fair Originals, blackjack and studio demo slots. Free play money, no cash value.</p>
      {me === null
        ? <button className="rv-btn hero-btn" type="button" onClick={() => join('register')}>Register and get 10,000 credits</button>
        : <Link className="rv-btn hero-btn" href="/games/blackjack">Play blackjack</Link>}
    </section>
  );
}

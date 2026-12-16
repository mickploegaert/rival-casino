'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useWallet } from './Wallet';

/**
 * The full illustrated background (public/background.png, served as background.webp) behind the top of the
 * home page. It moves a little with the mouse and fades into the page colour, so the Originals below sit on it.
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
      <h1>Play. Compete. <span>Repeat.</span></h1>
      <p>Provably fair Originals, blackjack, shared Crash rounds and head-to-head duels. Free virtual credits, no cash value.</p>
      {me === null && <div className="hero-cta"><button className="rv-btn hero-btn" type="button" onClick={() => join('register')}>Register and get 10,000 credits</button><button className="rv-btn ghost hero-btn" type="button" onClick={() => join('login')}>Login</button></div>}
      {me && <div className="hero-cta"><Link className="rv-btn hero-btn" href="/games/blackjack">Play blackjack</Link><Link className="rv-btn ghost hero-btn" href="/games/crash">Join the next Crash round</Link></div>}
    </section>
  );
}

'use client';
import { useEffect, useRef } from 'react';
import { useWallet } from './Wallet';
import Link from 'next/link';

/**
 * Layered key art: sky glow, the illustrated castles (public/background.png → background.webp), moon,
 * drifting smoke and particles, the emblem as mascot. Layers move at different depths with the mouse.
 * The CSS gradient on .hero-art is the fallback while the image loads or if it fails.
 */
export function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { me, join } = useWallet();
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', String((e.clientX - r.left) / r.width - 0.5));
        el.style.setProperty('--my', String((e.clientY - r.top) / r.height - 0.5));
      });
    };
    el.addEventListener('pointermove', move);
    return () => { el.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section className="hero" ref={ref}>
      <div className="hero-art" aria-hidden="true">
        <div className="layer sky" style={{ '--d': 6 } as React.CSSProperties} />
        <svg className="layer moon" style={{ '--d': 10 } as React.CSSProperties} viewBox="0 0 100 100"><defs><radialGradient id="moon"><stop offset=".55" stopColor="#f3ecff" /><stop offset="1" stopColor="#f3ecff" stopOpacity="0" /></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#moon)" opacity=".5" /><circle cx="50" cy="50" r="26" fill="#efe6ff" opacity=".85" /><circle cx="42" cy="44" r="5" fill="#d8ccf5" /><circle cx="58" cy="58" r="3.5" fill="#d8ccf5" /></svg>
        <div className="layer castles" style={{ '--d': 18 } as React.CSSProperties} />
        <svg className="layer smoke" style={{ '--d': 26 } as React.CSSProperties} viewBox="0 0 400 300" preserveAspectRatio="none">
          <defs><filter id="blur"><feGaussianBlur stdDeviation="10" /></filter></defs>
          <g filter="url(#blur)" fill="#ff4fb8">
            <ellipse className="puff p1" cx="300" cy="200" rx="60" ry="22" opacity=".35" />
            <ellipse className="puff p2" cx="320" cy="160" rx="46" ry="18" opacity=".3" />
            <ellipse className="puff p3" cx="290" cy="120" rx="38" ry="14" opacity=".22" />
          </g>
        </svg>
        <img className="layer mascot" style={{ '--d': 36 } as React.CSSProperties} src="/brand/rival-emblem.png" alt="" />
        <div className="layer particles" style={{ '--d': 44 } as React.CSSProperties}>{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
        <div className="fade" />
      </div>
      <div className="hero-copy">
        <h1>Play. Compete. <span>Repeat.</span></h1>
        <p>Provably fair Originals, shared Crash rounds and head-to-head duels. Free virtual credits, no cash value.</p>
        {me === null && <div className="hero-cta"><button className="rv-btn hero-btn" type="button" onClick={() => join('register')}>Register and get 10,000 credits</button><button className="rv-btn ghost hero-btn" type="button" onClick={() => join('login')}>Login</button></div>}
        {me && <div className="hero-cta"><Link className="rv-btn hero-btn" href="/games/crash">Join the next Crash round</Link><Link className="rv-btn ghost hero-btn" href="/games/duel">Challenge a rival</Link></div>}
      </div>
    </section>
  );
}

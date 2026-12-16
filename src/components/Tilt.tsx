'use client';
import { useEffect } from 'react';

const CARDS = '.game-card, .spot-lead, .spot-tile';

/** Originals and Featured cards lean toward the pointer (CSS reads --rx/--ry/--gx/--gy). One listener for the whole page. */
export function Tilt() {
  useEffect(() => {
    if (matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
    let card: HTMLElement | null = null;
    const reset = () => { card?.style.removeProperty('--rx'); card?.style.removeProperty('--ry'); card?.classList.remove('tilting'); card = null; };
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(CARDS) ?? null;
      if (el !== card) reset();
      if (!el) return;
      card = el;
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const k = el.classList.contains('game-card') ? 10 : 4; // small cards lean more than the wide banner
      el.classList.add('tilting');
      el.style.setProperty('--rx', `${((0.5 - py) * k).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${((px - 0.5) * k).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', reset);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', reset); };
  }, []);
  return null;
}

'use client';
import { useEffect, useRef } from 'react';

/**
 * Casino-themed edge between the page and the footer. variant: 'chips' (default, with marquee bulbs on top),
 * 'marquee', 'suits' or 'dice'. Chips shift slightly as you scroll; bulbs chase. Both stop with reduced motion.
 */
export function CasinoDivider({ variant = 'chips' }: { variant?: 'chips' | 'marquee' | 'suits' | 'dice' }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const on = () => el.style.setProperty('--roll', String((scrollY % 400) / 400));
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  const W = 1600, N = 34;
  const colors = ['#9565FF', '#2FD6A0', '#FFD166', '#FF4FB8'];
  return (
    <svg ref={ref} className={`casino-divider v-${variant}`} viewBox={`0 0 ${W} 110`} preserveAspectRatio="none" aria-hidden="true">
      {variant === 'suits' && <path d={Array.from({ length: 40 }, (_, i) => `M${i * 40} 110 L${i * 40 + 20} ${60 + (i % 3) * 8} L${i * 40 + 40} 110`).join(' ')} className="foot-fill" />}
      {variant === 'dice' && Array.from({ length: 24 }, (_, i) => <rect key={i} x={i * 68 + 10} y={70 + (i % 3) * 8} width={22 + (i % 2) * 8} height={22 + (i % 2) * 8} rx={5} transform={`rotate(${(i * 23) % 40 - 20} ${i * 68 + 22} 84)`} className="foot-fill" />)}
      {(variant === 'chips' || variant === 'marquee') && <path d={`M0 110 V70 ${Array.from({ length: 40 }, (_, i) => `Q${i * 40 + 20} 52 ${i * 40 + 40} 70`).join(' ')} V110 Z`} className="foot-fill" />}
      {variant === 'chips' && <g className="chips-row">{Array.from({ length: N }, (_, i) => {
        const cx = i * (W / (N - 1)), cy = 78 + ((i * 7) % 3) * 4, c = colors[i % 4];
        return <g key={i} transform={`translate(${cx} ${cy})`}><ellipse rx="26" ry="10" cy="6" fill="#000" opacity=".25" /><ellipse rx="26" ry="10" fill={c} /><ellipse rx="26" ry="10" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="7 6" opacity=".7" /><ellipse rx="14" ry="5" fill="none" stroke="#fff" strokeOpacity=".5" /></g>;
      })}</g>}
      {(variant === 'chips' || variant === 'marquee') && <g className="bulbs">{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={i * 40 + 20} cy={58} r={4} style={{ '--i': i % 4 } as React.CSSProperties} />)}</g>}
    </svg>
  );
}

'use client';
import { useEffect, useRef } from 'react';

export type Pt = { t: number; p: number };
/** The open (or last) position as the chart draws it, in display prices. */
export type Pos = { entryT: number; entry: number; endT?: number; bust: number; target: number; up: boolean; lev: number; label: string };

const WINDOW = 30_000; // ms of history across the chart
const PURPLE = '#8b5cf6';

/**
 * A live price chart on a canvas: scrolls smoothly in real time, eases its price range, draws the position
 * (white line from the entry), bust and auto sell lines, and the price tag on the right axis like a trading screen.
 */
export function Market({ feed, pos }: { feed: React.RefObject<Pt[]>; pos: React.RefObject<Pos | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const font = getComputedStyle(document.body).fontFamily;
    const view = { right: 0, lo: 0, hi: 0 };
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const pts = feed.current, P = pos.current;
      if (!pts.length) return;
      const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const axisW = 78, axisH = 26, x0 = 0, x1 = w - axisW, y0 = 14, y1 = h - axisH;

      // ease the right edge and price range so new ticks glide in instead of jumping
      const last = pts[pts.length - 1];
      const rightT = Math.min(Date.now(), last.t + 250);
      view.right = view.right ? view.right + (rightT - view.right) * 0.2 : rightT;
      const vis = pts.filter(q => q.t >= view.right - WINDOW - 1000);
      let lo = Math.min(...vis.map(q => q.p)), hi = Math.max(...vis.map(q => q.p));
      for (const v of P ? [P.entry, P.bust, P.target] : []) if (v && Math.abs(v / last.p - 1) < 0.05) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const span = Math.max(hi - lo, last.p * 0.003);
      lo -= span * 0.14; hi += span * 0.14;
      if (!view.hi) { view.lo = lo; view.hi = hi; } else { view.lo += (lo - view.lo) * 0.08; view.hi += (hi - view.hi) * 0.08; }
      const X = (t: number) => x1 - ((view.right - t) / WINDOW) * (x1 - x0);
      const Y = (p: number) => y1 - ((p - view.lo) / (view.hi - view.lo)) * (y1 - y0);

      // grid with prices on the right, times along the bottom
      ctx.font = `600 11px ${font}`; ctx.textBaseline = 'middle';
      for (let i = 0; i <= 6; i++) {
        const y = y0 + ((y1 - y0) * i) / 6;
        ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText((view.hi - ((view.hi - view.lo) * (y - y0)) / (y1 - y0)).toFixed(2), x1 + 12, y);
      }
      ctx.setLineDash([]); ctx.textAlign = 'center';
      for (let t = Math.ceil((view.right - WINDOW) / 10_000) * 10_000; t <= view.right; t += 10_000) {
        const x = X(t);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(new Date(t).toLocaleTimeString('en-GB'), x, h - 12);
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x, y1, 1, 5);
      }
      ctx.textAlign = 'left';

      // smooth line through the points (midpoint quadratic curves)
      const trace = (list: Pt[]) => {
        ctx.beginPath(); ctx.moveTo(X(list[0].t), Y(list[0].p));
        for (let i = 1; i < list.length - 1; i++) {
          const a = list[i], b = list[i + 1];
          ctx.quadraticCurveTo(X(a.t), Y(a.p), (X(a.t) + X(b.t)) / 2, (Y(a.p) + Y(b.p)) / 2);
        }
        const z = list[list.length - 1]; ctx.lineTo(X(z.t), Y(z.p));
      };
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, h); ctx.clip();
      trace(vis); ctx.lineTo(X(last.t), y1); ctx.lineTo(X(vis[0].t), y1); ctx.closePath();
      const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(139,92,246,.22)'); g.addColorStop(1, 'rgba(139,92,246,0)');
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = PURPLE; trace(vis); ctx.stroke();
      if (P) {
        const mine = vis.filter(q => q.t >= P.entryT && (!P.endT || q.t <= P.endT));
        if (mine.length > 1) { ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(255,255,255,.6)'; ctx.shadowBlur = 10; trace(mine); ctx.stroke(); ctx.shadowBlur = 0; }
        for (const [v, c, name] of [[P.bust, '#ff5d6c', 'Bust'], [P.target, '#2fd6a0', 'Auto sell']] as const) {
          if (!v || Y(v) < y0 || Y(v) > y1) continue;
          ctx.strokeStyle = c; ctx.setLineDash([4, 5]); ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
          ctx.fillStyle = c; ctx.fillText(name, x0 + 8, Y(v) - 9);
        }
        // entry marker with the position label, like the bet pills on a trading chart
        const ex = X(P.entryT), ey = Y(P.entry);
        if (ex > x0 - 40) {
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 4, 0, 7); ctx.fill();
          ctx.font = `700 11px ${font}`;
          const tw = ctx.measureText(P.label).width + 16, ty = P.up ? ey + 14 : ey - 34;
          ctx.fillStyle = 'rgba(16,12,32,.92)'; ctx.fillRect(ex - tw / 2, ty, tw, 20);
          ctx.strokeStyle = P.up ? '#2fd6a0' : '#ff5d6c'; ctx.strokeRect(ex - tw / 2 + .5, ty + .5, tw - 1, 19);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(P.label, ex, ty + 10); ctx.textAlign = 'left';
        }
      }
      ctx.restore();

      // head: pulsing dot, dashed line to the price tag on the axis
      const hx = X(last.t), hy = Y(last.p), prev = pts[pts.length - 2]?.p ?? last.p;
      const tag = last.p >= prev ? '#2fd6a0' : '#ff5d6c';
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x1, hy); ctx.stroke(); ctx.setLineDash([]);
      const pulse = (Date.now() % 1200) / 1200;
      ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - pulse)})`; ctx.beginPath(); ctx.arc(hx, hy, 6 + pulse * 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = tag; ctx.beginPath(); ctx.moveTo(x1 + 2, hy); ctx.lineTo(x1 + 9, hy - 10); ctx.lineTo(w - 2, hy - 10); ctx.lineTo(w - 2, hy + 10); ctx.lineTo(x1 + 9, hy + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `700 11px ${font}`; ctx.fillText(last.p.toFixed(2), x1 + 13, hy + 1);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [feed, pos]);
  return <canvas ref={ref} className="bull-canvas" role="img" aria-label="Live price chart" />;
}

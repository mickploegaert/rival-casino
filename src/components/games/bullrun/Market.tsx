'use client';
import { useEffect, useRef } from 'react';

/** One tick of the price. `s` counts up forever, so positions stay put when old ticks are dropped. */
export type Pt = { s: number; p: number; t: number };
/** The open (or last) position, by tick number, in display prices. */
export type Pos = { entryS: number; endS?: number; entry: number; bust: number; target: number; up: boolean; label: string };

const TICKS = 120; // ticks across the chart (30 s at 250 ms)
const TICK = 250;
const PURPLE = '#8b5cf6';

/**
 * Live price chart on a canvas. Ticks are laid out by number, not by clock, so late or bunched server
 * responses can never make the line jump back or tear; the newest segment grows over one tick.
 */
export function Market({ feed, pos }: { feed: React.RefObject<Pt[]>; pos: React.RefObject<Pos | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const font = getComputedStyle(document.body).fontFamily;
    const view = { head: 0, lo: 0, hi: 0 };
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const all = feed.current, P = pos.current;
      if (all.length < 3) return;
      const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const axisW = 78, axisH = 26, x0 = 0, x1 = w - axisW, y0 = 14, y1 = h - axisH;
      const now = Date.now();

      // the head trails the newest tick by up to one tick and glides toward it
      const last = all[all.length - 1];
      const target = last.s - 1 + Math.min(1, (now - last.t) / TICK);
      view.head = view.head && Math.abs(target - view.head) < 6 ? view.head + (target - view.head) * 0.25 : target;
      const hs = view.head, base = Math.floor(hs);
      const a = all.find(q => q.s === base), b = all.find(q => q.s === base + 1);
      const headP = a && b ? a.p + (b.p - a.p) * (hs - base) : (a ?? last).p;
      const vis = all.filter(q => q.s <= base && q.s >= hs - TICKS - 2);
      vis.push({ s: hs, p: headP, t: now });

      let lo = Math.min(...vis.map(q => q.p)), hi = Math.max(...vis.map(q => q.p));
      for (const v of P ? [P.entry, P.bust, P.target] : []) if (v && Math.abs(v / headP - 1) < 0.05) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const span = Math.max(hi - lo, headP * 0.003);
      lo -= span * 0.14; hi += span * 0.14;
      if (!view.hi) { view.lo = lo; view.hi = hi; } else { view.lo += (lo - view.lo) * 0.06; view.hi += (hi - view.hi) * 0.06; }
      const X = (s: number) => x1 - ((hs - s) / TICKS) * (x1 - x0);
      const Y = (p: number) => y1 - ((p - view.lo) / (view.hi - view.lo)) * (y1 - y0);

      // grid: prices on the right, clock times along the bottom
      ctx.font = `600 11px ${font}`; ctx.textBaseline = 'middle';
      for (let i = 0; i <= 6; i++) {
        const y = y0 + ((y1 - y0) * i) / 6;
        ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText((view.hi - ((view.hi - view.lo) * (y - y0)) / (y1 - y0)).toFixed(2), x1 + 12, y);
      }
      ctx.setLineDash([]); ctx.textAlign = 'center';
      const tHead = now - (target - hs) * TICK;
      for (let t = Math.ceil((tHead - TICKS * TICK) / 10_000) * 10_000; t <= tHead; t += 10_000) {
        const x = X(hs - (tHead - t) / TICK);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(new Date(t).toLocaleTimeString('en-GB'), x, h - 12);
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x, y1, 1, 5);
      }
      ctx.textAlign = 'left';

      // smooth line: midpoint quadratic curves through the ticks
      const trace = (list: Pt[]) => {
        ctx.beginPath(); ctx.moveTo(X(list[0].s), Y(list[0].p));
        for (let i = 1; i < list.length - 1; i++) {
          const p = list[i], q = list[i + 1];
          ctx.quadraticCurveTo(X(p.s), Y(p.p), (X(p.s) + X(q.s)) / 2, (Y(p.p) + Y(q.p)) / 2);
        }
        const z = list[list.length - 1]; ctx.lineTo(X(z.s), Y(z.p));
      };
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, h); ctx.clip();
      trace(vis); ctx.lineTo(X(hs), y1); ctx.lineTo(X(vis[0].s), y1); ctx.closePath();
      const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(139,92,246,.22)'); g.addColorStop(1, 'rgba(139,92,246,0)');
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = PURPLE; trace(vis); ctx.stroke();
      if (P) {
        const mine = vis.filter(q => q.s >= P.entryS && (P.endS === undefined || q.s <= P.endS));
        if (mine.length > 1) { ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(255,255,255,.6)'; ctx.shadowBlur = 10; trace(mine); ctx.stroke(); ctx.shadowBlur = 0; }
        for (const [v, c, name] of [[P.bust, '#ff5d6c', 'Bust'], [P.target, '#2fd6a0', 'Auto sell']] as const) {
          if (!v || Y(v) < y0 || Y(v) > y1) continue;
          ctx.strokeStyle = c; ctx.setLineDash([4, 5]); ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
          ctx.fillStyle = c; ctx.fillText(name, x0 + 8, Y(v) - 9);
        }
        const ex = X(P.entryS), ey = Y(P.entry);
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
      const hx = X(hs), hy = Y(headP), prev = all[all.length - 2].p;
      const tag = last.p >= prev ? '#2fd6a0' : '#ff5d6c';
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x1, hy); ctx.stroke(); ctx.setLineDash([]);
      const pulse = (now % 1200) / 1200;
      ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - pulse)})`; ctx.beginPath(); ctx.arc(hx, hy, 6 + pulse * 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = tag; ctx.beginPath(); ctx.moveTo(x1 + 2, hy); ctx.lineTo(x1 + 9, hy - 10); ctx.lineTo(w - 2, hy - 10); ctx.lineTo(w - 2, hy + 10); ctx.lineTo(x1 + 9, hy + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `700 11px ${font}`; ctx.fillText(headP.toFixed(2), x1 + 13, hy + 1);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [feed, pos]);
  return <canvas ref={ref} className="bull-canvas" role="img" aria-label="Live price chart" />;
}

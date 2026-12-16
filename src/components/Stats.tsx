'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

type Stats = { playing: Record<string, number>; online: number };
const EMPTY: Stats = { playing: {}, online: 0 };

/** Live counts from /api/stats: players who bet in each game in the last 10 minutes. */
export function useStats(ms = 10_000) {
  const [s, setS] = useState<Stats>(EMPTY);
  useEffect(() => {
    let on = true;
    const load = () => api<Stats>('/api/stats').then(d => on && setS(d)).catch(() => {});
    load();
    const t = setInterval(load, ms);
    return () => { on = false; clearInterval(t); };
  }, [ms]);
  return s;
}

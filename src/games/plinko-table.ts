// Plinko payout tables, shared by server and browser (no Node imports here).
export const PLINKO_ROWS = [8, 12, 16] as const;
export const PLINKO_RISKS = ['low', 'medium', 'high'] as const;
export type Risk = (typeof PLINKO_RISKS)[number];

// Payout grows as exp(a·d^q) with distance d from the centre bucket, then is scaled to a 99% return
// and rounded down, so every table returns slightly under 99% (asserted in fair.test.ts).
const CURVE: Record<Risk, [number, number]> = { low: [0.22, 1.3], medium: [0.26, 1.8], high: [0.4, 2] };
const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const tidy = (m: number) => (m < 10 ? Math.floor(m * 100) / 100 : m < 100 ? Math.floor(m * 10) / 10 : Math.floor(m));
const cache = new Map<string, number[]>();

export function plinkoTable(rows: number, risk: Risk): number[] {
  const key = `${rows}${risk}`;
  if (!cache.has(key)) {
    const [a, q] = CURVE[risk];
    const al = a * (8 / rows) ** (q - 0.3);
    const p = Array.from({ length: rows + 1 }, (_, k) => choose(rows, k) / 2 ** rows);
    const f = p.map((_, k) => Math.exp(al * Math.abs(k - rows / 2) ** q));
    const s = 0.99 / f.reduce((t, v, k) => t + v * p[k], 0);
    cache.set(key, f.map(v => tidy(v * s)));
  }
  return cache.get(key)!;
}

export const plinkoOdds = (rows: number) => Array.from({ length: rows + 1 }, (_, k) => choose(rows, k) / 2 ** rows);

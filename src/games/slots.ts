// RIVAL's own slots. Pure maths: the caller supplies the random numbers (seeded on the server, Math.random in tuning).
// Every pay is in multiples of the total bet. `scale` is tuned so each slot returns about 96.5% (see slots.test.ts).
export type Rng = () => number;
export type SlotId = 'kingdoms' | 'blades' | 'sevens';
export const SLOT_IDS: SlotId[] = ['kingdoms', 'blades', 'sevens'];
export const SLOT_RTP = 0.965;

const pick = (weights: number[], f: number) => {
  let t = weights.reduce((a, b) => a + b, 0) * f;
  for (let i = 0; i < weights.length; i++) if ((t -= weights[i]) < 0) return i;
  return weights.length - 1;
};
const floor2 = (x: number) => Math.floor(x * 100 + 1e-9) / 100;

// ---- Line slots: Crossed Blades (5×3, 10 lines) and Neon Sevens (3×3, 5 lines) ----

type LineDef = {
  kind: 'lines'; cols: number; rows: number; scale: number; maxWin: number;
  symbols: string[]; weights: number[]; lines: number[][];
  pays: Record<string, number[]>; // pays[symbol][count - minCount]
  minCount: number; wild?: string; scatter?: string;
  free?: { count: number; multiplier: number; scatterPays: number[] };
};
type Cell = { s: string; v?: number }; // v: value of a multiplier orb
export type LineWin = { line: number; sym: string; count: number; pay: number };
export type LineSpin = { grid: string[][]; wins: LineWin[]; scatters: number; pay: number };

const BLADE_LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1]];

// ---- Tumble slot: Rival Kingdoms (6×5, pays anywhere for 8+, winners fall away, orbs multiply) ----

type TumbleDef = {
  kind: 'tumble'; cols: number; rows: number; scale: number; maxWin: number;
  symbols: string[]; weights: number[];
  pays: Record<string, number[]>; // for 8–9, 10–11 and 12+ on the board
  orbValues: number[]; orbWeights: number[];
};
export type TumbleStep = { grid: Cell[][]; wins: { sym: string; count: number; pay: number }[] };

export const SLOTS: Record<SlotId, LineDef | TumbleDef> = {
  kingdoms: {
    kind: 'tumble', cols: 6, rows: 5, scale: 1, maxWin: 5000,
    symbols: ['amethyst', 'sapphire', 'emerald', 'topaz', 'shield', 'goblet', 'blade', 'crown', 'orb'],
    weights: [20, 19, 18, 17, 12, 10, 8, 6, 1.2],
    pays: { amethyst: [0.25, 0.75, 2], sapphire: [0.4, 0.9, 4], emerald: [0.5, 1, 5], topaz: [0.8, 1.2, 8], shield: [1, 1.5, 10], goblet: [1.5, 2, 12], blade: [2, 5, 15], crown: [10, 25, 50] },
    orbValues: [2, 3, 4, 5, 8, 10, 15, 20, 25, 50, 100], orbWeights: [30, 22, 16, 12, 8, 5, 3, 2, 1, 0.5, 0.2],
  },
  blades: {
    kind: 'lines', cols: 5, rows: 3, scale: 1, maxWin: 2500, minCount: 3,
    symbols: ['rune-a', 'rune-b', 'rune-c', 'rune-d', 'shield', 'goblet', 'blade', 'wild', 'portal'],
    weights: [22, 20, 18, 16, 9, 7, 5, 2.5, 2.5],
    lines: BLADE_LINES,
    pays: { 'rune-a': [0.1, 0.25, 1], 'rune-b': [0.1, 0.3, 1.2], 'rune-c': [0.15, 0.4, 1.5], 'rune-d': [0.2, 0.5, 2], shield: [0.4, 1, 4], goblet: [0.5, 1.5, 6], blade: [1, 3, 10], wild: [2, 5, 25] },
    wild: 'wild', scatter: 'portal', free: { count: 8, multiplier: 2, scatterPays: [1, 5, 20] },
  },
  sevens: {
    kind: 'lines', cols: 3, rows: 3, scale: 1, maxWin: 1000, minCount: 3,
    symbols: ['cherry', 'lemon', 'plum', 'bell', 'bar', 'seven'],
    weights: [25, 22, 20, 14, 9, 4],
    lines: [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]],
    pays: { cherry: [1], lemon: [1.5], plum: [2], bell: [4], bar: [10], seven: [50] },
  },
};

// Tuned scales (node src/games/slots.tune.mjs): applied on top of the pay tables above.
const SCALES: Record<SlotId, number> = { kingdoms: 0.5094, blades: 8.35, sevens: 2.321 };
for (const id of SLOT_IDS) SLOTS[id].scale = SCALES[id];

function lineSpin(d: LineDef, next: Rng, mult = 1): LineSpin {
  const grid = Array.from({ length: d.cols }, () => Array.from({ length: d.rows }, () => d.symbols[pick(d.weights, next())]));
  const wins: LineWin[] = [];
  d.lines.forEach((line, li) => {
    const cells = line.map((row, col) => grid[col][row]);
    const sym = cells.find(c => c !== d.wild) ?? d.wild!;
    if (sym === d.scatter) return;
    let count = 0;
    while (count < cells.length && (cells[count] === sym || cells[count] === d.wild)) count++;
    const pay = d.pays[sym]?.[count - d.minCount];
    if (count >= d.minCount && pay) wins.push({ line: li, sym, count, pay: pay * d.scale * mult });
  });
  const scatters = d.scatter ? grid.flat().filter(c => c === d.scatter).length : 0;
  return { grid, wins, scatters, pay: wins.reduce((t, w) => t + w.pay, 0) };
}

function spinLines(d: LineDef, next: Rng) {
  const base = lineSpin(d, next);
  const free: LineSpin[] = [];
  let scatterPay = 0;
  if (d.free && base.scatters >= 3) {
    scatterPay = d.free.scatterPays[Math.min(base.scatters, 5) - 3] * d.scale;
    for (let i = 0; i < d.free.count; i++) free.push(lineSpin(d, next, d.free.multiplier));
  }
  const total = base.pay + scatterPay + free.reduce((t, s) => t + s.pay, 0);
  return { kind: 'lines' as const, base, free, scatterPay, multiplier: floor2(Math.min(total, d.maxWin)) };
}

function spinTumble(d: TumbleDef, next: Rng) {
  const cell = (): Cell => {
    const s = d.symbols[pick(d.weights, next())];
    return s === 'orb' ? { s, v: d.orbValues[pick(d.orbWeights, next())] } : { s };
  };
  let grid = Array.from({ length: d.cols }, () => Array.from({ length: d.rows }, cell));
  const steps: TumbleStep[] = [];
  let total = 0;
  for (let n = 0; n < 50; n++) { // 50 tumbles is far beyond any real chain; stops a constant rng looping forever
    const counts: Record<string, number> = {};
    for (const c of grid.flat()) if (c.s !== 'orb') counts[c.s] = (counts[c.s] ?? 0) + 1;
    const wins = Object.entries(counts).filter(([, n]) => n >= 8)
      .map(([sym, count]) => ({ sym, count, pay: d.pays[sym][count >= 12 ? 2 : count >= 10 ? 1 : 0] * d.scale }));
    steps.push({ grid, wins });
    if (!wins.length) break;
    total += wins.reduce((t, w) => t + w.pay, 0);
    const gone = new Set(wins.map(w => w.sym));
    // Winners vanish, the rest fall down, new symbols drop in from the top.
    grid = grid.map(col => { const kept = col.filter(c => !gone.has(c.s)); return [...Array.from({ length: d.rows - kept.length }, cell), ...kept]; });
  }
  const orbs = grid.flat().reduce((t, c) => t + (c.v ?? 0), 0);
  if (total > 0 && orbs > 0) total *= orbs;
  return { kind: 'tumble' as const, steps, orbs, multiplier: floor2(Math.min(total, d.maxWin)) };
}

export type SpinResult = ReturnType<typeof spinLines> | ReturnType<typeof spinTumble>;

export function spin(id: SlotId, next: Rng): SpinResult {
  const d = SLOTS[id];
  return d.kind === 'lines' ? spinLines(d, next) : spinTumble(d, next);
}

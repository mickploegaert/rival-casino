// Tiny synthesised sound effects: no audio files to load.
let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('rival-muted') === '1';

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem('rival-muted', v ? '1' : '0'); } catch {}
}

function tone(freq: number, dur = 0.08, type: OscillatorType = 'sine', vol = 0.06, delay = 0) {
  if (muted || typeof window === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}

export const sfx = {
  click: () => tone(520, 0.05, 'triangle', 0.04),
  tick: () => tone(1400, 0.025, 'square', 0.015),
  peg: () => tone(900 + Math.random() * 500, 0.03, 'triangle', 0.025),
  gem: () => { tone(880, 0.07, 'sine', 0.05); tone(1320, 0.1, 'sine', 0.04, 0.05); },
  win: () => { tone(660, 0.1, 'triangle', 0.06); tone(990, 0.18, 'triangle', 0.06, 0.09); },
  lose: () => tone(130, 0.3, 'sawtooth', 0.04),
  card: () => { tone(2600, 0.025, 'triangle', 0.018); tone(1700, 0.04, 'triangle', 0.012, 0.015); },
  flip: () => { tone(1200, 0.03, 'triangle', 0.02); tone(1900, 0.03, 'triangle', 0.015, 0.05); },
  chip: () => { tone(3400, 0.018, 'square', 0.012); tone(2900, 0.02, 'square', 0.01, 0.04); },
};

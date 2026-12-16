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

/** An explosion: a burst of noise through a closing low-pass filter, with a falling thump under it. */
function boom() {
  if (muted || typeof window === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime, len = 0.9;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const noise = ctx.createBufferSource(); noise.buffer = buf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(140, t + len);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    noise.connect(lp).connect(g).connect(ctx.destination); noise.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.45);
    og.gain.setValueAtTime(0.4, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.5);
  } catch {}
}

/** A pitch slide, for whooshes and curses. */
function glide(from: number, to: number, dur: number, type: OscillatorType = 'sine', vol = 0.05, delay = 0) {
  if (muted || typeof window === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
/** Filtered noise: rattles, whooshes, shuffles. */
function noise(dur: number, freq: number, q = 1, vol = 0.08, delay = 0, sweepTo?: number) {
  if (muted || typeof window === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + delay;
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  } catch {}
}

export const sfx = {
  boom,
  click: () => tone(520, 0.05, 'triangle', 0.04),
  tick: () => tone(1400, 0.025, 'square', 0.015),
  peg: () => tone(900 + Math.random() * 500, 0.03, 'triangle', 0.025),
  /** Mines: each gem in a row rings a little higher. */
  gem: (streak = 0) => { const k = 2 ** (Math.min(streak, 14) / 12); tone(880 * k, 0.07, 'sine', 0.05); tone(1320 * k, 0.1, 'sine', 0.04, 0.05); },
  win: () => { tone(660, 0.1, 'triangle', 0.06); tone(990, 0.18, 'triangle', 0.06, 0.09); },
  lose: () => tone(130, 0.3, 'sawtooth', 0.04),
  card: () => { tone(2600, 0.025, 'triangle', 0.018); tone(1700, 0.04, 'triangle', 0.012, 0.015); },
  flip: () => { tone(1200, 0.03, 'triangle', 0.02); tone(1900, 0.03, 'triangle', 0.015, 0.05); },
  /** A natural 21: a quick rising arpeggio. */
  blackjack: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.08)); tone(1568, 0.35, 'sine', 0.04, 0.32); },
  chip: () => { tone(3400, 0.018, 'square', 0.012); tone(2900, 0.02, 'square', 0.01, 0.04); },
  /** Coins and a cash register bell: any cash out. */
  cashout: () => { [0, 0.04, 0.08].forEach(d => tone(2200 + Math.random() * 900, 0.05, 'triangle', 0.03, d)); tone(1568, 0.3, 'sine', 0.05, 0.12); tone(2093, 0.4, 'sine', 0.035, 0.16); },
  /** Towers: the chest creaks open and coins jingle, a little higher every floor. */
  chest: (floor = 0) => { glide(180, 120, 0.12, 'sawtooth', 0.02); [0, 1, 2].forEach(i => tone((1300 + floor * 90) * (1 + i * 0.26), 0.09, 'triangle', 0.035, 0.08 + i * 0.05)); },
  /** Towers trap: a cursed, falling groan with a breath of noise. */
  curse: () => { glide(420, 70, 0.9, 'sawtooth', 0.05); glide(427, 72, 0.9, 'sawtooth', 0.035); noise(0.7, 600, 0.8, 0.05, 0.05, 200); },
  /** Dice rattling in a cup and hitting the table. */
  rattle: () => { for (let i = 0; i < 7; i++) noise(0.03, 2600 + Math.random() * 1600, 4, 0.09, i * 0.045); noise(0.06, 900, 2, 0.12, 0.34); },
  /** A sword clash: inharmonic metal partials that ring out. */
  clash: () => { [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(420 * m, 0.6 - i * 0.1, 'sine', 0.05 / (i + 1))); noise(0.08, 5000, 1, 0.08); },
  /** Rocket take-off and Limbo's climb: a rising whoosh. */
  whoosh: (dur = 0.8) => { noise(dur, 300, 1.2, 0.1, 0, 3200); glide(90, 260, dur, 'sawtooth', 0.025); },
  /** Plinko ball landing in a bucket; bigger buckets ring higher. */
  bucket: (mult: number) => { tone(mult >= 10 ? 1046 : mult >= 2 ? 784 : 392, 0.18, 'triangle', 0.05); if (mult >= 10) tone(1568, 0.3, 'sine', 0.04, 0.08); },
  /** Bull Run: position opened. */
  trade: (up: boolean) => { glide(up ? 500 : 900, up ? 900 : 500, 0.14, 'triangle', 0.04); tone(up ? 1200 : 400, 0.08, 'sine', 0.03, 0.12); },
  /** Card slides off the shoe. */
  deal: () => noise(0.09, 3800, 0.9, 0.06, 0, 1500),
};

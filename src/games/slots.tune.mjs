// Measures each slot's return with scale 1 over many spins and prints the scale that gives SLOT_RTP.
// Run: node --experimental-strip-types src/games/slots.tune.mjs
import { spin, SLOTS, SLOT_IDS, SLOT_RTP } from './slots.ts';
const N = Number(process.argv[2] ?? 2_000_000);
for (const id of SLOT_IDS) {
  if (process.argv[3] !== 'check') SLOTS[id].scale = 1;
  let paid = 0, hits = 0, feature = 0;
  for (let i = 0; i < N; i++) {
    const r = spin(id, Math.random);
    paid += r.multiplier;
    if (r.multiplier > 0) hits++;
    if (r.kind === 'lines' && r.free.length) feature++;
  }
  console.log(id, 'rtp@1', (paid / N).toFixed(4), 'hit rate', (hits / N).toFixed(3), 'features', feature, 'scale', (SLOT_RTP / (paid / N)).toFixed(4));
}

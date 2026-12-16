// Rebuilds src/lib/pragmatic.json from the public slot list on pragmaticplay.fun. Run: node scripts/pragmatic-catalogue.mjs
import { writeFileSync } from 'node:fs';

const html = await (await fetch('https://www.pragmaticplay.fun/en/slots/', { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
const unescape = s => s.replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const today = new Date().toISOString().slice(0, 10);
const seen = new Set(), out = [];
for (const card of html.split('data-slot-card ').slice(1)) {
  const a = k => card.match(new RegExp(`${k}="([^"]*)"`))?.[1] ?? '';
  const s = a('data-game-symbol'), date = a('data-released');
  if (!s || seen.has(s) || date > today) continue; // skip duplicates and games not released yet
  seen.add(s);
  const tags = a('data-tags').split(',').filter(t => t && t !== 'upcoming-games').map(t => t.replace('-games', ''));
  out.push({ s, n: unescape(a('data-slot-name')), rtp: +a('data-rtp') || 0, vol: +a('data-volatility') || 0, max: Math.floor(+a('data-max-win') || 0), date, ...(tags.length ? { tags } : {}) });
}
if (out.length < 100) throw new Error(`Only ${out.length} games found; the page layout probably changed.`);
writeFileSync('src/lib/pragmatic.json', JSON.stringify(out));
console.log(out.length, 'slots written');

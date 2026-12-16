// Rebuilds src/lib/hacksaw.json from hacksawgaming.com/games/slots (and each game page for the max win). Run: node scripts/hacksaw-catalogue.mjs
import { writeFileSync } from 'node:fs';

const get = async u => (await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
const unescape = s => s.replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const list = await get('https://www.hacksawgaming.com/games/slots');
const out = [];
for (const item of list.split('<li class="GridListItem"').slice(1)) {
  const id = item.match(/data-gameid="(\d+)"/)?.[1];
  const name = item.match(/aria-label="([^"|]+?)\s*\|/)?.[1];
  const page = item.match(/href="(\/games\/[^"]+)"/)?.[1];
  if (!id || !name || out.some(g => g.s === id)) continue;
  // The site gives no RTP or release date; the max win only appears in the game's description.
  const text = page ? await get(`https://www.hacksawgaming.com${page}`) : '';
  const max = +(text.match(/max(?:imum)? win of ([\d,]+)/i)?.[1] ?? '0').replace(/,/g, '');
  out.push({ s: id, n: unescape(name).trim(), rtp: 0, vol: (item.match(/h_white\.png/g) ?? []).length, max, date: '', img: `https://www-live.hacksawgaming.com/casino_thumbnails/${id}.jpg`, p: 'hs' });
  await new Promise(r => setTimeout(r, 200)); // be polite
}
if (out.length < 30) throw new Error(`Only ${out.length} games found; the page layout probably changed.`);
writeFileSync('src/lib/hacksaw.json', JSON.stringify(out));
console.log(out.length, 'slots written');

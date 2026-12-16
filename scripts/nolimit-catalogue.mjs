// Rebuilds src/lib/nolimit.json from the public game pages on nolimitcity.com (via its sitemap). Run: node scripts/nolimit-catalogue.mjs
import { writeFileSync } from 'node:fs';

const get = async u => (await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
const pages = [...new Set([...(await get('https://nolimitcity.com/sitemap-0.xml')).matchAll(/https:\/\/nolimitcity\.com\/games\/([a-z0-9-]+)</g)].map(m => m[1]))];
const now = new Date().toISOString();
const out = [];
for (const slug of pages) {
  const html = await get(`https://nolimitcity.com/games/${slug}`);
  const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  const q = json && Object.values(JSON.parse(json).props.pageProps.initialState?.cmsApi?.queries ?? {}).find(x => x?.data?.tableId);
  const g = q?.data;
  // Only released slots that have a demo (tableId) and a square icon.
  if (!g || g.vertical !== 'slots' || !g.icon?.url || !g.releaseDate || g.releaseDate > now) { console.log('skip', slug); continue; }
  // vol: their volatility score is open-ended; mapped to our 1–5 scale.
  out.push({ s: g.tableId, n: g.name, rtp: g.math?.rtp ?? 0, vol: (v => v < 10 ? 3 : v < 20 ? 4 : 5)(g.math?.volatility ?? 0), max: Math.floor(+g.math?.maxPayout || 0), date: g.releaseDate.slice(0, 10), img: g.logo?.url ?? g.icon.url, p: 'nlc' }); // "logo" is their square tile with the game name on it
  await new Promise(r => setTimeout(r, 250)); // be polite
}
if (out.length < 30) throw new Error(`Only ${out.length} games found; the page layout probably changed.`);
writeFileSync('src/lib/nolimit.json', JSON.stringify(out));
console.log(out.length, 'slots written');

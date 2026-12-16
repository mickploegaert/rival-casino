// SlotsLaunch demo slots: signed iframe URLs and signed API calls, ported from the official
// slotslaunch-php client (github.com/slotslaunch/slotslaunch-php, src/Client.php). The secret never leaves the server.
import { createHmac } from 'node:crypto';

const BASE = 'https://slotslaunch.com';
const env = () => ({
  key: process.env.SLOTSLAUNCH_API_KEY ?? '',
  secret: process.env.SLOTSLAUNCH_API_SECRET ?? '',
  domain: (process.env.SLOTSLAUNCH_DOMAIN ?? 'localhost').replace(/^www\./, ''),
});
export const configured = () => !!(env().key && env().secret);

const hmac = (secret: string, payload: string) => createHmac('sha256', secret).update(payload).digest('hex');

/** Same as Client::signEmbed: HMAC of "gameId\nexp\ndomain". */
export const signEmbed = (secret: string, gameId: number, exp: number, domain: string) => hmac(secret, `${gameId}\n${exp}\n${domain}`);
/** Same as Client::apiHeaders: HMAC of "timestamp\nMETHOD\n/path". */
export const signApi = (secret: string, method: string, path: string, ts: number) => hmac(secret, `${ts}\n${method.toUpperCase()}\n${path}`);

export function iframeUrl(gameId: number, ttl = 3600, now = Date.now()) {
  const { key, secret, domain } = env();
  const exp = Math.floor(now / 1000) + ttl;
  return `${BASE}/iframe/${gameId}?token=${encodeURIComponent(key)}&exp=${exp}&sig=${signEmbed(secret, gameId, exp, domain)}`;
}

async function apiGet(path: string, query: Record<string, string | number> = {}) {
  const { key, secret, domain } = env();
  const ts = Math.floor(Date.now() / 1000);
  // The signature covers the path only; extra query args are appended afterwards (as the WordPress plugin does).
  const qs = new URLSearchParams({ token: key, ...Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])) });
  const res = await fetch(`${BASE}${path}?${qs}`, {
    headers: { Accept: 'application/json', Origin: domain, 'X-SL-Timestamp': String(ts), 'X-SL-Signature': signApi(secret, 'GET', path, ts) },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SlotsLaunch answered ${res.status}: ${text.replace(/<[^>]+>/g, ' ').slice(0, 200).trim()}`);
  return JSON.parse(text) as unknown;
}

export type SlotGame = { id: number; name: string; provider: string; thumb: string; type: string };

const str = (...v: unknown[]) => { for (const x of v) if (typeof x === 'string' && x.trim()) return x.trim(); return ''; };
const nameOf = (v: unknown) => (v && typeof v === 'object' ? str((v as { name?: unknown }).name, (v as { title?: unknown }).title) : str(v));

/**
 * shortcut: the game object's field names are not documented in the public repos; this accepts the
 * usual spellings. If a field comes back empty, check the raw object logged on the first load.
 */
export function normalize(raw: unknown): SlotGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  const id = Number(g.id ?? g.game_id);
  const name = str(g.name, g.title, g.game_name);
  if (!Number.isInteger(id) || id <= 0 || !name) return null;
  return {
    id, name,
    provider: nameOf(g.provider) || str(g.provider_name, g.providerName, g.studio, g.brand) || 'Other',
    thumb: str(g.thumb, g.thumbnail, g.image, g.img, g.cover, g.thumb_url, g.image_url, (g.images as Record<string, unknown> | undefined)?.thumb),
    type: nameOf(g.type) || str(g.category, g.game_type) || 'slot',
  };
}
export const listOf = (body: unknown): unknown[] =>
  Array.isArray(body) ? body : body && typeof body === 'object' ? (['data', 'games', 'items', 'results'].map(k => (body as Record<string, unknown>)[k]).find(Array.isArray) as unknown[] | undefined) ?? [] : [];

// Cached in memory for an hour: the catalogue changes slowly.
const cache = globalThis as { __slGames?: { at: number; games: SlotGame[] } };
let logged = false;

export async function games(): Promise<SlotGame[]> {
  if (!configured()) throw new Error('SlotsLaunch keys are missing in .env.local');
  if (cache.__slGames && Date.now() - cache.__slGames.at < 3_600_000) return cache.__slGames.games;
  const all: SlotGame[] = [];
  for (let page = 1; page <= 10; page++) {
    const items = listOf(await apiGet('/api/games', { page, per_page: 150 }));
    if (!logged && items[0]) { console.log('SlotsLaunch game fields:', Object.keys(items[0] as object).join(', ')); logged = true; }
    for (const it of items) { const g = normalize(it); if (g && !all.some(x => x.id === g.id)) all.push(g); }
    if (items.length < 150) break;
  }
  cache.__slGames = { at: Date.now(), games: all };
  return all;
}

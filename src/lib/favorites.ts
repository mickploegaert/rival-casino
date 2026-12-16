// Favourite games live in localStorage; a window event keeps every component in step.
const KEY = 'rival-favs';
export const getFavs = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export function toggleFav(slug: string) {
  const next = getFavs().includes(slug) ? getFavs().filter(s => s !== slug) : [...getFavs(), slug];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  dispatchEvent(new Event('rival-favs'));
  return next.includes(slug);
}

// Levels come from total credits wagered (play money). Pure, shared by server and browser.
export const TIERS = [
  { name: 'Bronze', from: 1, color: '#C98A5A' },
  { name: 'Silver', from: 10, color: '#C9CEDB' },
  { name: 'Gold', from: 20, color: '#FFD166' },
  { name: 'Platinum', from: 30, color: '#7FE3D3' },
  { name: 'Diamond', from: 40, color: '#8FB8FF' },
  { name: 'Rival', from: 50, color: '#C4AEFF' },
] as const;
export const MAX_LEVEL = 50;
/** Daily chest prize multiplier per tier (Bronze … Rival). */
export const CHEST_TIERS = [1, 2, 3, 5, 8, 12];

/** Credits (not units) wagered to reach a level: 0 for level 1, then growing ~n^2. Level 50 is 2.4M credits. */
export const xpFor = (level: number) => (level <= 1 ? 0 : Math.round(1000 * (level - 1) ** 2));

export function levelOf(wageredUnits: number) {
  const xp = wageredUnits / 100;
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpFor(level + 1)) level++;
  const tier = [...TIERS].reverse().find(t => level >= t.from)!;
  const next = level < MAX_LEVEL ? xpFor(level + 1) : xpFor(MAX_LEVEL);
  const base = xpFor(level);
  return { level, tier: tier.name, color: tier.color, xp, next, progress: level >= MAX_LEVEL ? 1 : (xp - base) / (next - base) };
}

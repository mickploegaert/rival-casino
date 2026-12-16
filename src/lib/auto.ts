export type Adjust = { mode: 'reset' | 'increase'; pct: string };

/** Next auto-bet stake in units: back to the base bet, or the last stake raised by a percentage (whole units, at least 1). */
export function nextStake(base: number, last: number, won: boolean, onWin: Adjust, onLoss: Adjust) {
  const rule = won ? onWin : onLoss;
  if (rule.mode === 'reset') return base;
  return Math.max(1, Math.round(last * (1 + (parseFloat(rule.pct) || 0) / 100)));
}

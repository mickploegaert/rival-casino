import { useEffect, useState } from 'react';
import { levelOf, TIERS, CHEST_TIERS } from '@/lib/levels';
import { sfx } from '@/lib/sound';

/** The Blender-rendered tier emblem (public/brand/badge-<tier>.webp) for a level. */
export const badgeOf = (level: number) => `/brand/badge-${TIERS.findLast(t => level >= t.from)!.name.toLowerCase()}.webp`;

/** Avatar (profile picture or initial) with a border in the tier colour that fills with level progress, and a level badge. */
export function LevelRing({ wagered, name, src, size = 32 }: { wagered: number; name: string; src?: string | null; size?: number }) {
  const l = levelOf(wagered);
  return (
    <span className={`lvl-ring tier-${l.tier.toLowerCase()}`} style={{ '--tc': l.color, '--p': l.progress, width: size, height: size, fontSize: size * 0.4 } as React.CSSProperties} title={`${l.tier} · level ${l.level}`} aria-hidden="true">
      <span className="lvl-face">{src ? <img src={src} alt="" /> : name[0]?.toUpperCase()}</span>
      <span className="lvl-num" style={{ backgroundImage: `url(${badgeOf(l.level)})` }}>{l.level}</span>
    </span>
  );
}

export function LevelBadge({ level, color }: { level: number; color: string }) {
  return <span className="lvl-badge" style={{ '--tc': color, backgroundImage: `url(${badgeOf(level)})` } as React.CSSProperties} title={`Level ${level}`}>{level}</span>;
}

/** Level-up moment: when your level goes up (checked after bets), the new badge pops up; a new tier also shows its bigger chest. */
export function LevelUp({ wagered, name, onRewards }: { wagered: number | undefined; name: string | undefined; onRewards: () => void }) {
  const [up, setUp] = useState<{ level: number; tier: string; newTier: boolean; mult: number } | null>(null);
  useEffect(() => {
    if (wagered === undefined || !name) return;
    const l = levelOf(wagered), key = `rival-lvl-${name}`;
    const was = Number(localStorage.getItem(key) || 0);
    localStorage.setItem(key, String(l.level));
    if (was && l.level > was) {
      const ti = TIERS.findLastIndex(t => l.level >= t.from);
      setUp({ level: l.level, tier: l.tier, newTier: TIERS.findLastIndex(t => was >= t.from) < ti, mult: CHEST_TIERS[ti] });
      sfx.cashout();
    }
  }, [wagered, name]);
  if (!up) return null;
  return (
    <div className="scrim lvlup-scrim" onClick={() => setUp(null)}>
      <div className={`lvlup ${up.newTier ? 'tier' : ''}`} role="dialog" aria-modal="true" aria-labelledby="lvlup-t" onClick={e => e.stopPropagation()}>
        <div className="lvlup-rays" aria-hidden="true" />
        <div className="lvlup-badge" style={{ backgroundImage: `url(${badgeOf(up.level)})` }}><b>{up.level}</b></div>
        <h2 id="lvlup-t">{up.newTier ? `${up.tier} unlocked` : 'Level up'}</h2>
        <p>{up.newTier ? `You reached level ${up.level}. Your daily chest is now ×${up.mult}.` : `You reached level ${up.level}. Check Rewards for your level reward.`}</p>
        <div className="lvlup-btns">
          <button type="button" className="rv-btn" onClick={() => { setUp(null); onRewards(); }}>Claim reward</button>
          <button type="button" className="rv-btn ghost" onClick={() => setUp(null)}>Keep playing</button>
        </div>
      </div>
    </div>
  );
}

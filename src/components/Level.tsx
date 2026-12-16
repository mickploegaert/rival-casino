import { levelOf, TIERS } from '@/lib/levels';

/** The Blender-rendered tier emblem (public/brand/badge-<tier>.webp) for a level. */
const badgeOf = (level: number) => `/brand/badge-${TIERS.findLast(t => level >= t.from)!.name.toLowerCase()}.webp`;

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

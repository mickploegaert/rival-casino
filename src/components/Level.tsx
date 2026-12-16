import { levelOf } from '@/lib/levels';

/** Avatar with a profile border in the tier colour and a level badge. */
export function LevelRing({ wagered, name, size = 32 }: { wagered: number; name: string; size?: number }) {
  const l = levelOf(wagered);
  return (
    <span className={`lvl-ring tier-${l.tier.toLowerCase()}`} style={{ '--tc': l.color, '--p': l.progress, width: size, height: size } as React.CSSProperties} title={`${l.tier} · level ${l.level}`} aria-hidden="true">
      <span className="lvl-face">{name[0]?.toUpperCase()}</span>
      <span className="lvl-num">{l.level}</span>
    </span>
  );
}

export function LevelBadge({ level, color }: { level: number; color: string }) {
  return <span className="lvl-badge" style={{ '--tc': color } as React.CSSProperties} title={`Level ${level}`}>{level}</span>;
}

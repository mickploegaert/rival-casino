/** Towers pieces: Blender renders (public/games/3d, made with tools/models.py) of a treasure chest behind a safe door and a cursed skull, burning, behind a trap. Animated in CSS. */
export function Chest({ open = true }: { open?: boolean }) {
  return (
    <svg className={`tw-chest ${open ? 'open' : ''}`} viewBox="0 0 64 56" aria-hidden="true">
      <defs><radialGradient id="tw-glow" cx="50%" cy="60%" r="60%"><stop offset="0" stopColor="#ffe9a0" stopOpacity=".95" /><stop offset="1" stopColor="#ffb547" stopOpacity="0" /></radialGradient></defs>
      {open && <ellipse className="tw-shine" cx="32" cy="24" rx="30" ry="20" fill="url(#tw-glow)" />}
      <image className="tw-body" href={open ? '/games/3d/chest-open.webp' : '/games/3d/chest.webp'} x={open ? 7 : 3} y={open ? 0 : 3} width={open ? 50 : 58} height={open ? 56 : 52} />
    </svg>
  );
}

// Three tongues of flame per layer, each flickering on its own delay: red outside, then orange, then a hot yellow core.
const FLAME = (x: number, w: number, h: number) => `M${x - w} 56 C${x - w} ${56 - h * 0.45} ${x - w * 0.2} ${56 - h * 0.6} ${x} ${56 - h} C${x + w * 0.2} ${56 - h * 0.6} ${x + w} ${56 - h * 0.45} ${x + w} 56 Z`;
const LAYERS: [string, number][] = [['#ff3b2f', 1], ['#ff8a1f', 0.78], ['#ffd44a', 0.52]];
const TONGUES: [number, number, number][] = [[17, 10, 42], [32, 14, 60], [47, 10, 44]];

export function Skull() {
  return (
    <svg className="tw-skull" viewBox="0 0 64 60" aria-hidden="true">
      <defs><filter id="tw-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".8" /></filter></defs>
      <g className="tw-fire" filter="url(#tw-blur)">
        {LAYERS.map(([c, k], l) => (
          <g key={c} fill={c}>
            {TONGUES.map(([x, w, h], i) => <path key={i} d={FLAME(x, w * k, h * k)} style={{ '--i': i + l * 3 } as React.CSSProperties} />)}
          </g>
        ))}
      </g>
      <image className="tw-head" href="/games/3d/skull.webp" x="14" y="11" width="36" height="47" />
    </svg>
  );
}

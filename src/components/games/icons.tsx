// Mines art: Blender renders (public/games/3d, script in the repo's tools/models.py) inside a 48×48 svg so the tile CSS keeps sizing them.
export function Gem() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="gem-model">
      <defs><radialGradient id="gem-glow" cx=".5" cy=".55" r=".5"><stop offset="0" stopColor="#b48cff" stopOpacity=".55" /><stop offset="1" stopColor="#b48cff" stopOpacity="0" /></radialGradient></defs>
      <circle cx="24" cy="25" r="23" fill="url(#gem-glow)" />
      <ellipse cx="24" cy="43" rx="12" ry="2" fill="#000" opacity=".3" />
      <image href="/games/3d/gem.webp" x="1" y="8" width="46" height="32" />
      <path d="M11 4.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#fff" className="gem-spark" />
    </svg>
  );
}

export function Mine() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="mine-model">
      <ellipse cx="22" cy="45" rx="13" ry="2" fill="#000" opacity=".35" />
      <image href="/games/3d/bomb.webp" x="5.5" y="0" width="37" height="46.5" />
    </svg>
  );
}

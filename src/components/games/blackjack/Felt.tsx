/**
 * The table itself, drawn once: a half-round table with a padded rail, lit from above, and the house rules
 * engraved in an arc around the RIVAL swords. Cards and bets are laid on top in HTML.
 */
const RAIL = 'M30 0 L970 0 L970 390 A470 470 0 0 1 500 860 A470 470 0 0 1 30 390 Z';
const FELT = 'M62 0 L938 0 L938 390 A438 438 0 0 1 500 828 A438 438 0 0 1 62 390 Z';
const ARC = 'M190 300 A520 520 0 0 0 810 300'; // a shallow smile between dealer and player; 665 long

function Engraved({ children, size, offset, anchor = 'middle' }: { children: string; size: number; offset: string; anchor?: 'start' | 'middle' | 'end' }) {
  const t = (dy: number, fill: string) => (
    <text fontFamily="var(--rv-display)" fontWeight="800" fontSize={size} letterSpacing=".14em" fill={fill} textAnchor={anchor} dy={dy}>
      <textPath href="#bj-arc" startOffset={offset}>{children}</textPath>
    </text>
  );
  return <g>{t(1.5, 'rgba(6,2,20,.55)')}{t(0, 'rgba(214,196,255,.42)')}</g>;
}

export function Felt() {
  return (
    <svg className="bj-felt" viewBox="0 0 1000 860" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <defs>
        <linearGradient id="bj-rail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2150" /><stop offset=".55" stopColor="#1a1238" /><stop offset="1" stopColor="#0e0920" />
        </linearGradient>
        <radialGradient id="bj-cloth" cx="50%" cy="12%" r="85%">
          <stop offset="0" stopColor="#4b3a96" /><stop offset=".45" stopColor="#2c2068" /><stop offset="1" stopColor="#170f3a" />
        </radialGradient>
        <pattern id="bj-weave" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 13 H26 M13 0 V26" stroke="rgba(255,255,255,.035)" strokeWidth="1" />
        </pattern>
        <clipPath id="bj-clip"><path d={FELT} /></clipPath>
        <filter id="bj-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="14" /></filter>
        <path id="bj-arc" d={ARC} />
      </defs>
      {/* rail: dark padded edge with a highlight along its top */}
      <path d={RAIL} fill="url(#bj-rail)" />
      <path d={RAIL} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="2" />
      {/* stitching along the padded leather rail, and a thin brass trim where it meets the cloth */}
      <path d="M46 0 L954 0 L954 390 A454 454 0 0 1 500 844 A454 454 0 0 1 46 390 Z" fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="2.5" strokeDasharray="8 6" transform="translate(0 1)" />
      <path d="M46 0 L954 0 L954 390 A454 454 0 0 1 500 844 A454 454 0 0 1 46 390 Z" fill="none" stroke="rgba(214,196,255,.22)" strokeWidth="1.6" strokeDasharray="8 6" />
      <path d="M59 0 L941 0 L941 390 A441 441 0 0 1 500 831 A441 441 0 0 1 59 390 Z" fill="none" stroke="#b98a3a" strokeOpacity=".55" strokeWidth="2" />
      <path d={FELT} fill="url(#bj-cloth)" />
      <g clipPath="url(#bj-clip)">
        <rect width="1000" height="860" fill="url(#bj-weave)" />
        {/* shadow the rail throws onto the cloth */}
        <path d={FELT} fill="none" stroke="rgba(4,0,16,.85)" strokeWidth="46" filter="url(#bj-soft)" />
        <ellipse cx="500" cy="60" rx="380" ry="260" fill="rgba(180,160,255,.10)" filter="url(#bj-soft)" />
      </g>
      <path d={FELT} fill="none" stroke="rgba(0,0,0,.5)" strokeWidth="2" />
      {/* engraved rules around the logo */}
      {/* lines under the text, open in the middle for the logo */}
      <use href="#bj-arc" transform="translate(0 12)" fill="none" stroke="rgba(214,196,255,.18)" strokeWidth="2" strokeDasharray="262 141 262" />
      <use href="#bj-arc" transform="translate(0 19)" fill="none" stroke="rgba(214,196,255,.08)" strokeWidth="1.5" strokeDasharray="250 165 250" />
      <Engraved size={19} offset="41%" anchor="end">BLACKJACK PAYS 3 TO 2</Engraved>
      <Engraved size={19} offset="59%" anchor="start">INSURANCE PAYS 2 TO 1</Engraved>
      <image href="/brand/rival-swords.webp" x="446" y="364" width="108" height="78" opacity=".4" />
      <text x="500" y="468" textAnchor="middle" fontFamily="var(--rv-body)" fontWeight="700" fontSize="13" letterSpacing=".3em" fill="rgba(214,196,255,.28)">DEALER STANDS ON ALL 17S</text>
    </svg>
  );
}

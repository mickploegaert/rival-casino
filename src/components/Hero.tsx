'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useWallet } from './Wallet';
import { Icon } from './icons';
import { bgOf, SLOTS, slotBySymbol, thumbOf } from '@/lib/slots';

/**
 * Full-bleed key art behind the top bar: public/background.png, served as AVIF/WebP in two sizes
 * (see README "Swapping the hero artwork"). It drifts a little with the mouse and fades into the page.
 * The gradient on .home-bg shows while the image loads or if it fails.
 */
export function HomeBackground() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', String(e.clientX / innerWidth - 0.5));
        el.style.setProperty('--my', String(e.clientY / innerHeight - 0.5));
      });
    };
    addEventListener('pointermove', move);
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return <div className="home-bg" ref={ref} aria-hidden="true"><div className="home-img" /></div>;
}

type Promo = { key: string; s: string; tag: string; title: string; text: string; href: string; img: string; fit?: 'cover' | 'art'; tone: string };

const art = (s: string) => slotBySymbol(s)?.img ?? '';
const PROMOS: Promo[] = [
  { key: 'olympus', s: 'vs20olympx', tag: 'Pragmatic Play', title: 'Gates of Olympus 1000', text: 'Zeus throws multipliers at you. Your landlord can\'t touch any of it.', href: '/casino/vs20olympx', img: bgOf('vs20olympx'), tone: '#E8A93B' },
  { key: 'wanted', s: '1067', tag: 'Hacksaw Gaming', title: 'Wanted Dead or a Wild', text: 'Wanted: one cowboy with nothing to lose. Literally nothing. It\'s play money.', href: '/casino/1067', img: art('1067'), tone: '#D9772B' },
  { key: 'sanq', s: 'SanQuentin', tag: 'Nolimit City', title: 'San Quentin xWays', text: 'Do the time, not the crime. Up to 150,000× and no parole officer.', href: '/casino/SanQuentin', img: art('SanQuentin'), tone: '#C2462E' },
  { key: 'bonanza', s: 'vs20fruitswx', tag: 'Pragmatic Play', title: 'Sweet Bonanza 1000', text: 'More sugar than your dentist allows. Zero calories, zero cash.', href: '/casino/vs20fruitswx', img: bgOf('vs20fruitswx'), tone: '#FF6FB5' },
  { key: 'mental', s: 'Mental', tag: 'Nolimit City', title: 'Mental', text: 'Certified insane. Recommended by 0 out of 10 therapists.', href: '/casino/Mental', img: art('Mental'), tone: '#9C8B6E' },
];

/** Featured layout: 'spotlight' (slot of the week + four tiles) or 'row' (the previous row of five). Change this one word to switch back. */
const FEATURED_STYLE: 'spotlight' | 'row' = 'spotlight';
const VOL = ['', 'Low', 'Low', 'Medium', 'High', 'Very high'];
/** A different slot leads every week (weeks counted from 1 Jan 1970, so everyone sees the same one). */
const weekPick = () => Math.floor(Date.now() / (7 * 86_400_000)) % PROMOS.length;

/** The full game tile, title included (never cropped). Pragmatic also has a wide background for the banner. */
const poster = (p: Promo) => { const g = slotBySymbol(p.s); return g ? thumbOf(g) : p.img; };
const wide = (p: Promo) => p.img !== poster(p);

function Spotlight() {
  const lead = PROMOS[weekPick()];
  const rest = PROMOS.filter(p => p !== lead);
  const g = slotBySymbol(lead.s);
  return (
    <div className="spot">
      <Link href={lead.href} className={`spot-lead ${wide(lead) ? 'wide' : ''}`} style={{ '--tone': lead.tone } as React.CSSProperties}>
        <img className="spot-bg" src={lead.img} alt="" />
        <img className="spot-poster" src={poster(lead)} alt="" />
        <span className="spot-copy">
          <small className="spot-week"><Icon name="star" size={14} />Slot of the week</small>
          <small className="spot-studio">{lead.tag}</small>
          <b>{lead.title}</b>
          <span className="spot-text">{lead.text}</span>
          <span className="spot-facts">
            {g?.max ? <i>{g.max.toLocaleString('en')}× max win</i> : null}
            {g && VOL[g.vol] ? <i>{VOL[g.vol]} volatility</i> : null}
            {g?.rtp ? <i>{g.rtp}% RTP</i> : null}
          </span>
          <em className="rv-btn spot-play">Play demo <Icon name="chevron" size={16} /></em>
        </span>
      </Link>
      <div className="spot-tiles">
        {rest.map(p => (
          <Link key={p.key} href={p.href} className="spot-tile" style={{ '--tone': p.tone } as React.CSSProperties}>
            <img className="spot-tile-bg" src={poster(p)} alt="" loading="lazy" />
            <span className="spot-tile-copy"><small>{p.tag}</small><b>{p.title}</b><span>{p.text}</span><em>Play <Icon name="chevron" size={12} /></em></span>
            <img className="spot-tile-poster" src={poster(p)} alt="" loading="lazy" />
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Home top: the key art is the hero. Headline in the sky between the two castles, promo tiles along the bottom (as on Stake). */
export function Hero() {
  const { me, join } = useWallet();
  const row = useRef<HTMLDivElement>(null);
  const move = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth, behavior: 'smooth' });
  return (
    <section className="home-hero">
      <div className="hero-copy">
        <h1>The first casino that <span>can&apos;t take your money.</span></h1>
        <p>Because it&apos;s all play money. Provably fair Originals, {SLOTS.length.toLocaleString('en')} studio slots and zero regrets in the morning.</p>
        <div className="hero-ctas">
          {me === null
            ? <button className="rv-btn hero-btn" type="button" onClick={() => join('register')}>Register and get 10,000 credits</button>
            : <Link className="rv-btn hero-btn" href="/originals">Play Originals</Link>}
          <Link className="rv-btn ghost hero-btn" href="/casino">Open the Casino</Link>
        </div>
      </div>
      {FEATURED_STYLE === 'spotlight' ? <div className="promo-wrap"><div className="promo-head"><h2><Icon name="gift" size={18} />Featured</h2></div><Spotlight /></div> : <div className="promo-wrap">
        <div className="promo-head">
          <h2><Icon name="gift" size={18} />Featured</h2>
          <div className="row-ctrl"><button type="button" aria-label="Previous promotions" onClick={() => move(-1)}>‹</button><button type="button" aria-label="More promotions" onClick={() => move(1)}>›</button></div>
        </div>
        <div className="promo-row" ref={row}>
          {PROMOS.map(p => (
            <Link key={p.key} href={p.href} className={`promo-card ${p.fit === 'art' ? 'is-art' : ''}`} style={{ '--tone': p.tone } as React.CSSProperties}>
              <span className="promo-text"><small>{p.tag}</small><b>{p.title}</b><span>{p.text}</span><em>Play now <Icon name="chevron" size={14} /></em></span>
              <span className="promo-media"><img src={p.img} alt="" loading="lazy" /></span>
            </Link>
          ))}
        </div>
      </div>}
    </section>
  );
}

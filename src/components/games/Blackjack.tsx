'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField } from './kit';
import { api, fmt, toUnits } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin, noteResult } from '@/lib/winToast';
import { CardFace, CardBack, RANKS, SUIT_CHARS } from './blackjack/CardArt';
import { Felt } from './blackjack/Felt';

import { Icon, Btc } from '../icons';
import { RTP, PAIR_UP, TRIO } from '@/games/blackjack';
import { hint } from '@/games/strategy';

type Hand = { cards: number[]; bet: number; total: number; soft: boolean; done: boolean; doubled: boolean; surrendered: boolean };
type Side = { stake: number; name: string; pays: number } | null;
type View = {
  wager: number; over: boolean; active: number; dealer: number[]; dealerTotal: number; hands: Hand[];
  canSplit: boolean; canDouble: boolean; canSurrender: boolean; insurance: 'offer' | 'taken' | 'declined' | null; insured: number;
  side: { pair: Side; trio: Side };
};
type Res = View & { done: boolean; balance?: number; payout?: number; multiplier?: number; nonce?: number };

const label = (c: number) => `${RANKS[c % 13]}${SUIT_CHARS[Math.floor(c / 13) % 4]}`;

/** A CSS time variable in ms (the CSS build may rewrite 170ms as .17s). */
const ms = (el: Element, name: string) => { const v = getComputedStyle(el).getPropertyValue(name).trim(); return (parseFloat(v) || 0) * (v.endsWith('ms') ? 1 : 1000); };

/**
 * One card. It is measured against the deck before the first paint and flies out of it face down
 * (--fx/--fy/--fs = offset and scale from the deck), then turns over once it has landed.
 * The hole card stays down until the dealer reveals it.
 */
function Card({ c, hand, i, delay, sideways, hole, takeFrom, flipAt = 0 }: { c?: number; hand: number; i: number; delay: number; sideways?: boolean; hole?: boolean; takeFrom?: (c: number) => DOMRect | undefined; flipAt?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  const [fly, setFly] = useState(false);
  const [moved, setMoved] = useState(false);
  const landAt = useRef(0);
  const last = useRef<DOMRect | null>(null);
  const slide = (el: HTMLElement, from: DOMRect) => {
    const to = el.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top;
    if (Math.hypot(dx, dy) > 2) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .25, 1)' });
  };
  // A card that keeps its place in the DOM but moves (the hands spread out after a split) glides to its new spot.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.getAnimations().length) return;
    if (last.current && landAt.current < performance.now()) slide(el, last.current);
    last.current = el.getBoundingClientRect();
  });
  useLayoutEffect(() => {
    const el = ref.current, deck = el?.closest('.bj-table')?.querySelector('.bj-deck');
    if (!el || !deck) return;
    // The second card of a split pair: slides face up from where it lay into its new hand, no trip to the shoe.
    const from = c !== undefined ? takeFrom?.(c) : undefined;
    if (from) { setMoved(true); setUp(true); slide(el, from); landAt.current = performance.now() + 420; return; }
    const a = deck.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.style.setProperty('--fx', `${a.left + a.width / 2 - (b.left + b.width / 2)}px`);
    el.style.setProperty('--fy', `${a.top + a.height / 2 - (b.top + b.height / 2)}px`);
    el.style.setProperty('--fs', (a.width / b.width).toFixed(3));
    landAt.current = performance.now() + delay * ms(el, '--bj-stagger') + ms(el, '--bj-deal');
    setFly(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (c === undefined || up || (hole && !fly)) return;
    const t = setTimeout(() => { setUp(true); sfx.flip(); }, Math.max(40, landAt.current - performance.now(), flipAt - performance.now()));
    return () => clearTimeout(t);
  }, [c, up, fly, hole, flipAt]);
  const style = {
    '--rot': sideways ? '90deg' : '0deg', '--dx': '0px', // cards lie straight, as on Stake
    '--delay': `calc(${delay} * var(--bj-stagger))`,
  } as React.CSSProperties;
  return (
    <div ref={ref} data-c={c} className={`bjc ${fly ? 'fly' : ''} ${moved ? 'moved' : ''} ${sideways ? 'sideways' : ''} ${hole ? 'hole' : ''}`} style={style}>
      <div className={`bjc-flip ${up ? 'up' : ''}`}>
        <div className="bjc-face back"><CardBack /></div>
        <div className="bjc-face front">{c !== undefined && <CardFace c={c} />}</div>
      </div>
    </div>
  );
}

function outcome(h: Hand, v: View, single: boolean): [string, 'win' | 'lose' | 'push'] | null {
  if (!v.over) return null;
  if (h.surrendered) return ['Surrendered', 'lose'];
  const bj = single && h.cards.length === 2 && h.total === 21;
  const dealerBJ = v.dealer.length === 2 && v.dealerTotal === 21;
  if (bj && !dealerBJ) return ['Blackjack', 'win'];
  if (h.total > 21) return ['Bust', 'lose'];
  if (dealerBJ) return bj ? ['Push', 'push'] : ['Dealer blackjack', 'lose'];
  if (v.dealerTotal > 21 || h.total > v.dealerTotal) return ['Win', 'win'];
  return h.total === v.dealerTotal ? ['Push', 'push'] : ['Lose', 'lose'];
}
const handPay = (h: Hand, v: View, o: string | undefined) =>
  !o ? 0 : o === 'Blackjack' ? v.wager * 2.5 : o === 'Win' ? v.wager * h.bet * 2 : o === 'Push' ? v.wager * h.bet : o === 'Surrendered' ? Math.floor(v.wager / 2) : 0;

// Deal order on a fresh round: you, dealer, you, dealer (hole). Later cards come one after another.
const orderIn = (v: View | null, who: 'p' | 'd', i: number, hand = 0, dOff = 0) =>
  v && v.hands.length === 1 && v.dealer.length <= 2 && i < 2 ? (who === 'p' ? i * 2 : i * 2 + 1)
    : who === 'd' ? Math.max(0, i - 1) * 1.5 + 1.5 + dOff
    : v && v.hands.length > 1 && i === 1 ? 2.5 + Math.max(0, hand - v.active) * 1.5 // after a split: the pair parts first, then each hand gets its card
    : 0;
// Same timings as --bj-deal / --bj-stagger / --bj-flip in globals.css.
const TIMES = { normal: { deal: 420, stagger: 170, flip: 360 }, fast: { deal: 200, stagger: 80, flip: 180 } };
/** How long until every card this response added is on the table and face up, so nothing gives the result away early. */
function revealMs(old: View | null, r: View, fresh: boolean, fast: boolean, dOff = 0) {
  const t = fast ? TIMES.fast : TIMES.normal;
  let last = -1;
  r.hands.forEach((h, hi) => h.cards.forEach((_, i) => { if (fresh || i >= (old?.hands[hi]?.cards.length ?? 0) || (r.hands.length > (old?.hands.length ?? 1) && i === 1)) last = Math.max(last, orderIn(r, 'p', i, hi)); }));
  r.dealer.forEach((_, i) => { if (fresh || i >= (old?.dealer.length ?? 0)) last = Math.max(last, orderIn(r, 'd', i, 0, dOff)); });
  const holeTurns = !fresh && r.over && !old?.over; // the hole card flips in place before the dealer draws
  if (holeTurns) last = Math.max(last, dOff);
  if (last < 0) return holeTurns ? t.flip + 80 : 0;
  return last * t.stagger + t.deal + t.flip + 80;
}

export default function Blackjack() {
  const b = useBet();
  const [v, setV] = useState<Res | null>(null);
  const [nonce, setNonce] = useState<number>();
  const [sides, setSides] = useState(false);
  const [pair, setPair] = useState('1.00');
  const [trio, setTrio] = useState('1.00');
  const [fast, setFast] = useState(false);
  const [say, setSay] = useState('');
  const [tip, setTip] = useState('');
  const [round, setRound] = useState(0); // new key per round, so every round deals fresh cards
  const prev = useRef<Res | null>(null);
  // What the player may see: totals, results and the win card trail the cards until they have landed.
  const [shown, setShown] = useState<{ r: Res; round: number } | null>(null);
  const [natural, setNatural] = useState(false);
  const roundRef = useRef(0);
  const splitFrom = useRef<{ c: number; r: DOMRect }[]>([]);
  const dOff = useRef(0); // dealer delay (in staggers) after a split
  const holeAt = useRef(0);
  const takeFrom = (c: number) => { const k = splitFrom.current.findIndex(m => m.c === c); return k < 0 ? undefined : splitFrom.current.splice(k, 1)[0].r; };

  useEffect(() => { api<{ round: Res | null }>('/api/play?game=blackjack').then(r => { if (r.round) { prev.current = r.round; setV(r.round); setShown({ r: r.round, round: 0 }); } }).catch(() => {}); }, []);
  useEffect(() => { try { setFast(localStorage.getItem('rival-bj-fast') === '1'); } catch {} }, []);

  async function send(body: Record<string, unknown>) {
    const r = await b.send<Res>({ game: 'blackjack', ...body });
    if (!r) return;
    const old = prev.current; prev.current = r;
    if (r.nonce !== undefined) setNonce(r.nonce);
    const fresh = body.action === 'start';
    // Before a split shows: where each of your cards lies now, so the one that moves to the new hand can slide from there.
    splitFrom.current = body.action === 'split' ? [...document.querySelectorAll<HTMLElement>('.bj-spot .bjc[data-c]')].map(el => ({ c: Number(el.dataset.c), r: el.getBoundingClientRect() })) : [];
    if (fresh) { roundRef.current += 1; setRound(roundRef.current); setNatural(false); }
    const thisRound = roundRef.current;
    setV(r);
    // A split that ends the hand (split aces): the dealer waits until the new cards of both hands are down.
    dOff.current = body.action === 'split' && r.over ? Math.max(...r.hands.map((_, hi) => orderIn(r, 'p', 1, hi))) + 1 : 0;
    const tm = fast ? TIMES.fast : TIMES.normal;
    holeAt.current = dOff.current ? performance.now() + dOff.current * tm.stagger + tm.deal : 0;
    const wait = revealMs(fresh ? null : old, r, fresh, fast, dOff.current);
    const newCards = r.hands.reduce((t, h) => t + h.cards.length, 0) + r.dealer.length - (old && body.action !== 'start' ? old.hands.reduce((t, h) => t + h.cards.length, 0) + old.dealer.length : 0);
    for (let k = 0; k < Math.min(newCards, 6); k++) setTimeout(sfx.deal, k * (fast ? 60 : 120));
    if (fresh && r.balance !== undefined) b.wallet.setBalance(r.balance); // the bet leaves the wallet straight away
    const settle = () => {
      setShown({ r, round: thisRound });
      if (r.balance !== undefined) b.wallet.setBalance(r.balance);
      if (!r.done) return;
      const stake = r.wager * r.hands.reduce((t, h) => t + h.bet, 0) + r.insured + (r.side.pair?.stake ?? 0) + (r.side.trio?.stake ?? 0);
      const bj = r.hands.length === 1 && outcome(r.hands[0], r, true)?.[0] === 'Blackjack';
      if (bj) { setNatural(true); sfx.blackjack(); }
      if ((r.payout ?? 0) > stake) { if (!bj) sfx.cashout(); showWin('blackjack', r.multiplier ?? 0, r.payout ?? 0); } else if ((r.payout ?? 0) < stake) sfx.lose(); else { sfx.chip(); showWin('blackjack', 1, r.payout ?? 0, true); } // a push shows its card too
      noteResult('blackjack', r.multiplier ?? 0, (r.payout ?? 0) > stake);
    };
    setTimeout(settle, wait);
    const h = r.hands[r.active];
    setTimeout(() => setSay(`Your hand: ${h.cards.map(label).join(' ')}, ${h.total}. Dealer ${r.over ? `has ${r.dealer.map(label).join(' ')}, ${r.dealerTotal}` : `shows ${label(r.dealer[0])}`}.${r.insurance === 'offer' ? ' Insurance is on offer.' : ''}`), wait);
  }
  /** Last round's cards sweep into the discard tray, then the new round deals. */
  async function sweep() {
    const tray = document.querySelector('.bj-discard')?.getBoundingClientRect();
    const cards = [...document.querySelectorAll<HTMLElement>('.bj-table .bjc')];
    if (!tray || !cards.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sfx.deal();
    await Promise.all(cards.map((el, k) => {
      const r = el.getBoundingClientRect();
      return el.animate([{ translate: '0 0', rotate: '0deg', opacity: 1 }, { translate: `${tray.left + tray.width / 2 - (r.left + r.width / 2)}px ${tray.top + tray.height / 2 - (r.top + r.height / 2)}px`, rotate: `${-20 + k * 7}deg`, scale: '.55', opacity: .2 }],
        { duration: fast ? 220 : 380, delay: k * 25, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' }).finished.catch(() => {});
    }));
  }
  const deal = async (units = b.units) => {
    sfx.chip();
    await sweep();
    send({ action: 'start', wager: units, ...(sides ? { pair: toUnits(pair) || 0, trio: toUnits(trio) || 0 } : {}) });
  };
  const act = (action: string) => { sfx.click(); setTip(''); send({ action }); };

  const s = shown && shown.round === round ? shown.r : null; // the revealed state of this round
  const ready = !v || s === v;
  const playing = !!v && !v.over;
  const offer = ready && v?.insurance === 'offer';
  const turn = ready && playing && !offer; // no decisions while cards are still in the air
  const can = {
    hit: turn, stand: turn, double: turn && !!v?.canDouble, split: turn && !!v?.canSplit, surrender: turn && !!v?.canSurrender, insure: offer,
  };

  // Hotkeys: H hit, S stand, D double, P split, R surrender, I take insurance, N decline. Space deals (in GameFrame).
  const keys = useRef({ can, act, busy: b.busy });
  keys.current = { can, act, busy: b.busy };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      const { can, act, busy } = keys.current;
      if (busy) return;
      const map: Record<string, [boolean, string]> = { h: [can.hit, 'hit'], s: [can.stand, 'stand'], d: [can.double, 'double'], p: [can.split, 'split'], r: [can.surrender, 'surrender'], i: [can.insure, 'insure'], n: [can.insure, 'noinsure'] };
      const m = map[e.key.toLowerCase()];
      if (m?.[0]) { e.preventDefault(); act(m[1]); }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);

  const staked = v ? v.wager * v.hands.reduce((t, h) => t + h.bet, 0) + v.insured + (v.side.pair?.stake ?? 0) + (v.side.trio?.stake ?? 0) : b.units;
  const single = (v?.hands.length ?? 1) === 1;
  const order = (who: 'p' | 'd', i: number, hand = 0) => orderIn(v, who, i, hand, who === 'd' ? dOff.current : 0);

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={playing || b.busy} />
        <label className="toggle-row"><input type="checkbox" checked={sides} onChange={e => setSides(e.target.checked)} disabled={playing} /> Side bets</label>
        {sides && <div className="side-inputs">
          <SideInput id="pair" name="Perfect Pairs" value={pair} set={setPair} disabled={playing}
            table={[['Mixed pair', PAIR_UP.mixed - 1], ['Coloured pair', PAIR_UP.colour - 1], ['Perfect pair', PAIR_UP.perfect - 1]]} rtp={RTP.pairUp} />
          <SideInput id="trio" name="21+3" value={trio} set={setTrio} disabled={playing}
            table={[['Flush', TRIO.flush - 1], ['Straight', TRIO.straight - 1], ['Three of a kind', TRIO.trips - 1], ['Straight flush', TRIO.straightFlush - 1], ['Suited trips', TRIO.suitedTrips - 1]]} rtp={RTP.trio} />
        </div>}
        {!playing && <button className="rv-btn big-btn" onClick={() => deal()} disabled={b.busy || !ready}>{v?.over ? `Rebet & deal · $${fmt(b.units)}` : 'Place bet'}</button>}
        {!playing && v?.over && <button className="rv-btn ghost" onClick={() => { b.setWager(fmt(b.units * 2).replace(/,/g, '')); deal(b.units * 2); }} disabled={b.busy || !ready}>Double bet & deal · ${fmt(b.units * 2)}</button>}
        <ProfitField wager={staked} multiplier={s?.done && s.multiplier !== undefined ? s.multiplier : 1} />
        <Err text={b.err} />
        <Proof nonce={nonce} />
      </div>

      <div className={`stage bj-stage ${fast ? 'fast' : ''} ${natural ? 'natural' : ''}`}>
        <p className="sr-only" aria-live="polite">{say}</p>
        <div className="bj-table">
          <Felt />
          <div className="bj-shoe" aria-hidden="true"><img src="/games/3d/shoe.webp" alt="" /><div className="bj-deck" /></div>
          <div className="bj-discard" aria-hidden="true"><CardBack /><CardBack /></div>
          {natural && <div key={`bj${round}`} className="bj-natural" aria-hidden="true"><b>Blackjack!</b></div>}

          <div className="bj-dealer">
            {/* the house: the Rival bot grins when you lose and sulks when you win */}
            <img className="bj-dealer-bot" alt="" src={s?.done ? ((s.payout ?? 0) > staked ? '/games/3d/bot-sad.webp' : (s.payout ?? 0) < staked ? '/games/3d/bot-happy.webp' : '/games/3d/bot.webp') : '/games/3d/bot.webp'} />
            <div className="bj-hand-row">
              <div className="bj-cards">
                {/* one list, so the hole card stays the same element and turns over where it lies */}
                {v && (v.over ? v.dealer : [v.dealer[0], undefined]).map((c, i) => <Card key={`${round}-d${i}`} c={c} hand={9} i={i} delay={order('d', i)} hole={i === 1} flipAt={i === 1 ? holeAt.current : 0} />)}
              </div>
              {s && <span key={round} className={`bj-total ${s.dealerTotal > 21 ? 'bust' : s.dealerTotal === 21 ? 'is21' : ''}`}>{s.dealerTotal}</span>}
            </div>
            {s?.insurance === 'taken' && <span className="bj-chip-note">Insured ${fmt(s.insured)}</span>}
          </div>

          <div className={`bj-spots n${v?.hands.length ?? 1}`}>
            {(v?.hands ?? [null]).map((h, hi) => {
              const sh = s?.hands[hi]; // this hand as far as the player has seen it
              const o = sh && s ? outcome(sh, s, single) : null;
              const active = turn && v!.hands.length > 1 && hi === v!.active;
              const paid = o ? handPay(sh!, s!, o[0]) : 0;
              return (
                <div key={hi} className={`bj-spot ${active ? 'active' : ''} ${o ? o[1] : ''}`}>
                  <div className="bj-hand-row">
                    <div className="bj-cards">
                      {h?.cards.map((c, i) => <Card key={`${round}-${c}-${h.cards.indexOf(c) === i ? '' : i}`} c={c} hand={hi} i={i} delay={order('p', i, hi)} sideways={h.doubled && i === 2} takeFrom={takeFrom} />)}
                    </div>
                    {sh && <span key={round} className={`bj-total ${o ? o[1] : ''} ${o?.[0] === 'Blackjack' ? 'bj' : sh.total > 21 ? 'bust' : sh.total === 21 ? 'is21' : ''}`}>{o?.[0] === 'Blackjack' ? 'BJ' : sh.soft && sh.total < 21 ? `Soft ${sh.total}` : sh.total}</span>}
                  </div>
                  <span className="bj-ring" aria-hidden="true" />
                  {hi === 0 && single && <span className="bj-side-rings" aria-hidden="true"><i className={v?.side.pair ? 'on' : ''}>PP</i><i className={v?.side.trio ? 'on' : ''}>21+3</i></span>}
                  <span className="bj-bet"><small>Bet</small><Btc size={16} /><span>${fmt((h ? h.bet : 1) * (v?.wager ?? b.units))}</span></span>
                  {o && <span className={`bj-ribbon ${o[1]} ${o[0] === 'Blackjack' ? 'gold' : ''}`}><b>{o[0]}</b>{paid > 0 && <small>${fmt(paid)}</small>}</span>}
                </div>
              );
            })}
          </div>
          {s && (s.side.pair || s.side.trio) && (
            <div className="bj-sides">
              {(['pair', 'trio'] as const).map(k => { const sb = s.side[k]; return sb && (
                sb.pays
                  ? <span key={k} className="bj-sidepop"><small>{k === 'pair' ? 'Perfect Pairs' : '21+3'}</small><b>{sb.name}!</b><em>{sb.pays}× · ${fmt(sb.stake * sb.pays)}</em></span>
                  : <span key={k} className="bj-pill lose">{k === 'pair' ? 'Perfect Pairs' : '21+3'}: no win</span>
              ); })}
            </div>
          )}
        </div>

        <div className="bj-toolbar">
          {turn && v && <button type="button" className="bj-tool" onClick={() => setTip(hint(v.hands[v.active].cards, v.dealer[0], { split: can.split, double: can.double, surrender: can.surrender }))}><Icon name="fair" size={15} />{tip ? `Basic strategy: ${tip}` : 'Hint'}</button>}
          <span className="bj-rtp">RTP {RTP.main}%</span>
        <label className="bj-tool" title="Fast mode"><input type="checkbox" checked={fast} onChange={e => { setFast(e.target.checked); try { localStorage.setItem('rival-bj-fast', e.target.checked ? '1' : '0'); } catch {} }} /> <span>Fast</span></label>
        </div>
        <div className="bj-actionbar">
            {offer ? (
              <div className="bj-insure" role="group" aria-labelledby="bj-ins-t">
                <span className="bj-ins-icon" aria-hidden="true"><Icon name="fair" size={26} /></span>
                <div className="bj-ins-text">
                  <b id="bj-ins-t">Insurance?</b>
                  <small>The dealer shows an ace. If the hole card makes Blackjack, insurance pays 2 to 1.</small>
                </div>
                <div className="bj-ins-nums">
                  <span><small>Costs</small><b><Btc size={13} />${fmt(Math.floor(v!.wager / 2))}</b></span>
                  <span><small>Pays</small><b className="win-text"><Btc size={13} />${fmt(Math.floor(v!.wager / 2) * 3)}</b></span>
                </div>
                <div className="bj-ins-btns">
                  <button className="bj-act gold" onClick={() => act('insure')} disabled={b.busy}>Insure <kbd>I</kbd></button>
                  <button className="bj-act" onClick={() => act('noinsure')} disabled={b.busy}>No thanks <kbd>N</kbd></button>
                </div>
              </div>
            ) : (
              <div className="bj-actions">
                <button className="bj-act" onClick={() => act('hit')} disabled={!can.hit || b.busy}><Icon name="hit" />Hit</button>
                <button className="bj-act" onClick={() => act('stand')} disabled={!can.stand || b.busy}><Icon name="stand" />Stand</button>
                <button className="bj-act" onClick={() => act('split')} disabled={!can.split || b.busy}><Icon name="split" />Split</button>
                <button className="bj-act" onClick={() => act('double')} disabled={!can.double || b.busy}><Icon name="double" />Double</button>
                <button className="bj-act small" onClick={() => act('surrender')} disabled={!can.surrender || b.busy} title="Surrender: give up and get half your bet back (R)"><Icon name="surrender" size={16} />Surrender{can.surrender && v ? <small>+{fmt(Math.floor(v.wager / 2))}</small> : null}</button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

function SideInput({ id, name, value, set, disabled, table, rtp }: { id: string; name: string; value: string; set: (v: string) => void; disabled: boolean; table: [string, number][]; rtp: number }) {
  return (
    <div className="side-input">
      <label htmlFor={id}>{name} <span className="mut">RTP {rtp}%</span>
        <span className="side-help" tabIndex={0} aria-label={`${name} pays: ${table.map(([n, p]) => `${n} ${p} to 1`).join(', ')}`}>?
          <span className="side-tip" role="tooltip">{table.map(([n, p]) => <span key={n}><b>{n}</b>{p} to 1</span>)}</span>
        </span>
      </label>
      <input id={id} inputMode="decimal" value={value} disabled={disabled} onChange={e => set(e.target.value.replace(/[^0-9.]/g, ''))} onBlur={() => set((parseFloat(value) || 0).toFixed(2))} />
    </div>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField } from './kit';
import { api, fmt, toUnits } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';
import { CardFace, CardBack, RANKS, SUIT_CHARS } from './blackjack/CardArt';
import { RTP, PAIR_UP, TRIO } from '@/games/blackjack';

type Hand = { cards: number[]; bet: number; total: number; soft: boolean; done: boolean; doubled: boolean; surrendered: boolean };
type Side = { stake: number; name: string; pays: number } | null;
type View = {
  wager: number; over: boolean; active: number; dealer: number[]; dealerTotal: number; hands: Hand[];
  canSplit: boolean; canDouble: boolean; canSurrender: boolean; insurance: 'offer' | 'taken' | 'declined' | null; insured: number;
  side: { pair: Side; trio: Side };
};
type Res = View & { done: boolean; balance?: number; payout?: number; multiplier?: number; nonce?: number };

const label = (c: number) => `${RANKS[c % 13]}${SUIT_CHARS[Math.floor(c / 13) % 4]}`;
const jitter = (a: number, b: number) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** One card. New cards fly in from the shoe along a curve; the hole card flips when it is revealed. */
function Card({ c, hand, i, delay, sideways, hole }: { c?: number; hand: number; i: number; delay: number; sideways?: boolean; hole?: boolean }) {
  const [up, setUp] = useState(c !== undefined && !hole);
  useEffect(() => { if (c !== undefined && !up) { const t = setTimeout(() => { setUp(true); sfx.flip(); }, 40); return () => clearTimeout(t); } }, [c, up]);
  const style = {
    '--rot': sideways ? '90deg' : `${(jitter(hand, i) * 3 - 1.5).toFixed(2)}deg`, '--dx': `${(jitter(i, hand) * 6 - 3).toFixed(1)}px`,
    '--delay': `calc(${delay} * var(--bj-stagger))`,
  } as React.CSSProperties;
  return (
    <div className={`bjc ${sideways ? 'sideways' : ''} ${hole ? 'hole' : ''}`} style={style}>
      <div className={`bjc-flip ${up ? 'up' : ''}`}>
        <div className="bjc-face back"><CardBack /></div>
        <div className="bjc-face front">{c !== undefined && <CardFace c={c} />}</div>
      </div>
    </div>
  );
}

const DENOMS: [number, string][] = [[100_000, '#E8B64B'], [10_000, '#9565FF'], [1_000, '#2FD6A0'], [100, '#D8404E'], [10, '#4F5BFF']];
function Chips({ units, state }: { units: number; state?: string }) {
  const chips: string[] = [];
  let left = units;
  for (const [v, col] of DENOMS) while (left >= v && chips.length < 7) { chips.push(col); left -= v; }
  if (!chips.length && units > 0) chips.push(DENOMS[4][1]);
  return (
    <div className={`chipstack ${state ?? ''}`} aria-hidden="true">
      {chips.map((col, i) => <span key={i} style={{ '--c': col, '--i': i, '--jx': `${(jitter(units, i) * 4 - 2).toFixed(1)}px` } as React.CSSProperties} />)}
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

export default function Blackjack() {
  const b = useBet();
  const [v, setV] = useState<Res | null>(null);
  const [nonce, setNonce] = useState<number>();
  const [sides, setSides] = useState(false);
  const [pair, setPair] = useState('1.00');
  const [trio, setTrio] = useState('1.00');
  const [fast, setFast] = useState(false);
  const [say, setSay] = useState('');
  const prev = useRef<Res | null>(null);

  useEffect(() => { api<{ round: Res | null }>('/api/play?game=blackjack').then(r => r.round && setV(r.round)).catch(() => {}); }, []);
  useEffect(() => { try { setFast(localStorage.getItem('rival-bj-fast') === '1'); } catch {} }, []);

  async function send(body: Record<string, unknown>) {
    const r = await b.send<Res>({ game: 'blackjack', ...body });
    if (!r) return;
    const old = prev.current; prev.current = r;
    if (r.nonce !== undefined) setNonce(r.nonce);
    setV(r);
    const newCards = r.hands.reduce((t, h) => t + h.cards.length, 0) + r.dealer.length - (old && body.action !== 'start' ? old.hands.reduce((t, h) => t + h.cards.length, 0) + old.dealer.length : 0);
    for (let k = 0; k < Math.min(newCards, 6); k++) setTimeout(sfx.card, k * (fast ? 60 : 120));
    const settle = () => {
      if (r.balance !== undefined) b.wallet.setBalance(r.balance);
      if (!r.done) return;
      const stake = r.wager * r.hands.reduce((t, h) => t + h.bet, 0) + r.insured + (r.side.pair?.stake ?? 0) + (r.side.trio?.stake ?? 0);
      if ((r.payout ?? 0) > stake) { sfx.win(); showWin('blackjack', r.multiplier ?? 0, r.payout ?? 0); } else if ((r.payout ?? 0) < stake) sfx.lose(); else sfx.chip();
    };
    setTimeout(settle, r.done ? (fast ? 350 : 700) : 0);
    const h = r.hands[r.active];
    setSay(`Your hand: ${h.cards.map(label).join(' ')}, ${h.total}. Dealer ${r.over ? `has ${r.dealer.map(label).join(' ')}, ${r.dealerTotal}` : `shows ${label(r.dealer[0])}`}.${r.insurance === 'offer' ? ' Insurance is on offer.' : ''}`);
  }
  const deal = () => {
    sfx.chip();
    send({ action: 'start', wager: b.units, ...(sides ? { pair: toUnits(pair) || 0, trio: toUnits(trio) || 0 } : {}) });
  };
  const act = (action: string) => { sfx.click(); send({ action }); };

  const playing = !!v && !v.over;
  const offer = v?.insurance === 'offer';
  const can = {
    hit: playing && !offer, stand: playing && !offer, double: playing && !offer && !!v?.canDouble, split: playing && !offer && !!v?.canSplit,
    surrender: playing && !offer && !!v?.canSurrender, insure: offer,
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
  // Deal order on a fresh round: you, dealer, you, dealer (hole).
  const order = (who: 'p' | 'd', i: number) => (v && v.hands.length === 1 && v.dealer.length <= 2 && i < 2 ? (who === 'p' ? i * 2 : i * 2 + 1) : who === 'd' ? Math.max(0, i - 1) * 1.5 + 1.5 : 0);

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={playing || b.busy} />
        <button type="button" className="max-btn" disabled={playing || b.busy || !b.wallet.me} onClick={() => b.setWager(((b.wallet.me?.balance ?? 0) / 100).toFixed(2))}>Max</button>
        <label className="toggle-row"><input type="checkbox" checked={sides} onChange={e => setSides(e.target.checked)} disabled={playing} /> Side bets</label>
        {sides && <div className="side-inputs">
          <SideInput id="pair" name="Pair Up" value={pair} set={setPair} disabled={playing}
            table={[['Perfect pair', PAIR_UP.perfect - 1], ['Colour pair', PAIR_UP.colour - 1], ['Mixed pair', PAIR_UP.mixed - 1]]} rtp={RTP.pairUp} />
          <SideInput id="trio" name="Trio" value={trio} set={setTrio} disabled={playing}
            table={[['Suited trips', TRIO.suitedTrips - 1], ['Straight flush', TRIO.straightFlush - 1], ['Three of a kind', TRIO.trips - 1], ['Straight', TRIO.straight - 1], ['Flush', TRIO.flush - 1]]} rtp={RTP.trio} />
        </div>}
        {!playing && <button className="rv-btn big-btn" onClick={deal} disabled={b.busy}>Place bet</button>}
        {offer ? (
          <div className="bj-insure" role="group" aria-label="Insurance">
            <p>Dealer shows an ace. Insurance costs {fmt(Math.floor(v!.wager / 2))} and pays 2 to 1.</p>
            <div className="bj-actions">
              <button className="rv-btn" onClick={() => act('insure')} disabled={b.busy}>Insure <kbd>I</kbd></button>
              <button className="rv-btn ghost" onClick={() => act('noinsure')} disabled={b.busy}>No thanks <kbd>N</kbd></button>
            </div>
          </div>
        ) : (
          <div className="bj-actions">
            <button className="rv-btn ghost" onClick={() => act('hit')} disabled={!can.hit || b.busy}>Hit <kbd>H</kbd></button>
            <button className="rv-btn ghost" onClick={() => act('stand')} disabled={!can.stand || b.busy}>Stand <kbd>S</kbd></button>
            <button className="rv-btn ghost" onClick={() => act('double')} disabled={!can.double || b.busy}>Double <kbd>D</kbd></button>
            <button className="rv-btn ghost" onClick={() => act('split')} disabled={!can.split || b.busy}>Split <kbd>P</kbd></button>
            <button className="rv-btn ghost wide" onClick={() => act('surrender')} disabled={!can.surrender || b.busy}>Surrender, get half back <kbd>R</kbd></button>
          </div>
        )}
        <ProfitField wager={staked} multiplier={v?.done && v.multiplier !== undefined ? v.multiplier : 1} />
        <Err text={b.err} />
        <label className="toggle-row"><input type="checkbox" checked={fast} onChange={e => { setFast(e.target.checked); try { localStorage.setItem('rival-bj-fast', e.target.checked ? '1' : '0'); } catch {} }} /> Fast mode</label>
        <Proof nonce={nonce} />
      </div>

      <div className={`stage bj-stage ${fast ? 'fast' : ''}`}>
        <p className="sr-only" aria-live="polite">{say}</p>
        <div className="bj-felt">
          <div className="bj-shoe" aria-hidden="true"><CardBack /><CardBack /><CardBack /></div>
          <div className="bj-tray" aria-hidden="true" />
          <svg className="bj-print" viewBox="0 0 800 300" aria-hidden="true">
            <defs><path id="bj-arc1" d="M110 62 Q400 232 690 62" /><path id="bj-arc2" d="M150 14 Q400 168 650 14" /></defs>
            <text><textPath href="#bj-arc1" startOffset="50%" textAnchor="middle" className="bj-arc-big">BLACKJACK PAYS 3 TO 2</textPath></text>
            <text><textPath href="#bj-arc2" startOffset="50%" textAnchor="middle" className="bj-arc-small">INSURANCE PAYS 2 TO 1 · DEALER STANDS ON ALL 17s</textPath></text>
            <image href="/brand/rival-mark.svg" x="380" y="196" width="40" height="40" opacity=".22" />
          </svg>

          <div className="bj-dealer">
            <div className="bj-cards">
              {v ? v.dealer.map((c, i) => <Card key={i} c={c} hand={9} i={i} delay={order('d', i)} hole={i === 1} />) : null}
              {v && !v.over && <Card key={1} hand={9} i={1} delay={order('d', 1)} hole />}
            </div>
            {v && <span className="bj-total">{v.dealerTotal}{!v.over ? ' + ?' : ''}</span>}
            {v?.insurance === 'taken' && <span className="bj-chip-note">Insured {fmt(v.insured)}</span>}
          </div>

          <div className={`bj-spots n${v?.hands.length ?? 1}`}>
            {(v?.hands ?? [null]).map((h, hi) => {
              const o = h && v ? outcome(h, v, single) : null;
              const active = playing && !offer && hi === v!.active;
              return (
                <div key={hi} className={`bj-spot ${active ? 'active' : ''} ${o ? o[1] : ''}`}>
                  <div className="bj-cards">
                    {h?.cards.map((c, i) => <Card key={i} c={c} hand={hi} i={i} delay={order('p', i)} sideways={h.doubled && i === 2} />)}
                  </div>
                  {h && <span className="bj-total">{h.soft && h.total < 21 ? `${h.total - 10}/${h.total}` : h.total}</span>}
                  <div className="bj-circle">
                    <Chips units={(h ? h.bet : 1) * (v?.wager ?? b.units)} state={o ? o[1] : undefined} />
                  </div>
                  {o && <span className={`bj-pill ${o[1]}`}>{o[0]}{handPay(h!, v!, o[0]) > 0 ? ` · ${fmt(handPay(h!, v!, o[0]))}` : ''}</span>}
                </div>
              );
            })}
            {v && (v.side.pair || v.side.trio) && (
              <div className="bj-sides">
                {(['pair', 'trio'] as const).map(k => { const s = v.side[k]; return s && (
                  <span key={k} className={`bj-pill ${s.pays ? 'win' : 'lose'}`}>{k === 'pair' ? 'Pair Up' : 'Trio'}: {s.pays ? `${s.name} · ${fmt(s.stake * s.pays)}` : 'no win'}</span>
                ); })}
              </div>
            )}
          </div>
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

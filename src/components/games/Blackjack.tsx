'use client';
import { useEffect, useState } from 'react';
import { useBet, WagerInput, Proof, Err, ProfitField } from './kit';
import { api, fmt } from '@/lib/client';
import { sfx } from '@/lib/sound';

type Hand = { cards: number[]; bet: number; total: number; soft: boolean; done: boolean };
type View = { wager: number; over: boolean; active: number; dealer: number[]; dealerTotal: number; hands: Hand[]; canSplit: boolean; canDouble: boolean };
type Res = View & { done: boolean; balance?: number; payout?: number; multiplier?: number; nonce?: number };

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];

function Card({ c, hidden, i }: { c?: number; hidden?: boolean; i: number }) {
  if (hidden || c === undefined) return <div className="pcard back" style={{ '--i': i } as React.CSSProperties} aria-label="Face-down card"><img src="/brand/rival-mark.svg" alt="" /></div>;
  const rank = RANKS[c % 13], suit = Math.floor(c / 13);
  return (
    <div className={`pcard ${suit === 1 || suit === 2 ? 'red' : ''}`} style={{ '--i': i } as React.CSSProperties} aria-label={`${rank} of ${NAMES[suit]}`}>
      <span className="corner">{rank}<i>{SUITS[suit]}</i></span>
      <span className="pip">{SUITS[suit]}</span>
      <span className="corner flip">{rank}<i>{SUITS[suit]}</i></span>
    </div>
  );
}

function outcome(h: Hand, v: View) {
  if (!v.over) return null;
  const bj = v.hands.length === 1 && h.cards.length === 2 && h.total === 21;
  const dealerBJ = v.dealer.length === 2 && v.dealerTotal === 21;
  if (bj && !dealerBJ) return ['Blackjack', 'win'];
  if (h.total > 21) return ['Bust', 'lose'];
  if (dealerBJ) return bj ? ['Push', 'push'] : ['Dealer blackjack', 'lose'];
  if (v.dealerTotal > 21 || h.total > v.dealerTotal) return ['Win', 'win'];
  return h.total === v.dealerTotal ? ['Push', 'push'] : ['Lose', 'lose'];
}

export default function Blackjack() {
  const b = useBet();
  const [v, setV] = useState<Res | null>(null);
  const [nonce, setNonce] = useState<number>();

  useEffect(() => { api<{ round: Res | null }>('/api/play?game=blackjack').then(r => r.round && setV(r.round)).catch(() => {}); }, []);

  async function send(body: Record<string, unknown>) {
    const r = await b.send<Res>({ game: 'blackjack', ...body });
    if (!r) return;
    if (r.balance !== undefined) b.wallet.setBalance(r.balance);
    if (r.nonce !== undefined) setNonce(r.nonce);
    setV(r);
    if (r.done) (r.payout ?? 0) > 0 ? sfx.win() : sfx.lose();
    else sfx.tick();
  }
  const deal = () => { sfx.click(); send({ action: 'start', wager: b.units }); };
  const act = (action: string) => send({ action });

  const playing = !!v && !v.over;
  const staked = v ? v.hands.reduce((t, h) => t + h.bet, 0) : 1;
  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={playing || b.busy} />
        {!playing && <button className="rv-btn big-btn" onClick={deal} disabled={b.busy}>{v ? 'Deal again' : 'Bet'}</button>}
        <div className="bj-actions">
          <button className="rv-btn ghost" onClick={() => act('hit')} disabled={!playing || b.busy}>Hit</button>
          <button className="rv-btn ghost" onClick={() => act('stand')} disabled={!playing || b.busy}>Stand</button>
          <button className="rv-btn ghost" onClick={() => act('split')} disabled={!playing || b.busy || !v?.canSplit}>Split</button>
          <button className="rv-btn ghost" onClick={() => act('double')} disabled={!playing || b.busy || !v?.canDouble}>Double</button>
        </div>
        <ProfitField wager={v ? v.wager * staked : b.units} multiplier={v?.done && v.multiplier !== undefined ? v.multiplier : 1} />
        <Err text={b.err} />
        {v?.done && <p className={`result-note ${(v.payout ?? 0) > v.wager * staked ? 'win-text' : (v.payout ?? 0) === v.wager * staked ? '' : 'lose-text'}`}>
          {(v.payout ?? 0) > 0 ? `Paid ${fmt(v.payout!)}` : 'The house takes this one.'}
        </p>}
        <p className="small mut" style={{ margin: 0 }}>Double and split add one more bet of {fmt(v?.wager ?? b.units)}.</p>
        <Proof nonce={nonce} />
      </div>
      <div className="stage bj-stage">
        <div className="bj-table">
          <div className="bj-row dealer">
            <div className="bj-cards">
              {v ? v.dealer.map((c, i) => <Card key={i} c={c} i={i} />) : [<Card key="a" hidden i={0} />, <Card key="b" hidden i={1} />]}
              {v && !v.over && <Card hidden i={1} />}
            </div>
            {v && <span className="bj-total">{v.dealerTotal}</span>}
          </div>
          <p className="bj-rules">BLACKJACK PAYS 3 TO 2<span>Dealer stands on all 17s · Infinite deck</span></p>
          <div className="bj-row player">
            {(v?.hands ?? [{ cards: [], bet: 1, total: 0, soft: false, done: false }]).map((h, hi) => {
              const o = v && outcome(h, v);
              return (
                <div key={hi} className={`bj-hand ${playing && v!.hands.length > 1 && hi === v!.active ? 'active' : ''} ${o ? o[1] : ''}`}>
                  <div className="bj-cards">{h.cards.length ? h.cards.map((c, i) => <Card key={i} c={c} i={i} />) : [<Card key="a" hidden i={0} />, <Card key="b" hidden i={1} />]}</div>
                  {v && <span className="bj-total">{h.soft && h.total < 21 ? `${h.total - 10}/${h.total}` : h.total}{h.bet === 2 ? ' · 2×' : ''}</span>}
                  {o && <span className={`bj-result ${o[1]}`}>{o[0]}</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

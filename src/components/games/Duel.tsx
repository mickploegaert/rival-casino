'use client';
import { useEffect, useRef, useState } from 'react';
import { useBet, WagerInput, Stat, Proof, Err } from './kit';
import { api, fmt, x } from '@/lib/client';
import { sfx } from '@/lib/sound';
import { showWin } from '@/lib/winToast';

type Res = { you: number; rival: number; multiplier: number; payout: number; balance: number; nonce: number };

function HouseDuel() {
  const b = useBet();
  const [res, setRes] = useState<Res | null>(null);
  const [shown, setShown] = useState<[number, number]>([0, 0]);
  const [settled, setSettled] = useState(true);
  const raf = useRef(0);

  async function fight() {
    sfx.click();
    const r = await b.send<Res>({ game: 'duel', wager: b.units });
    if (!r) return;
    b.wallet.setBalance(r.balance);
    b.wallet.hold(r.payout);
    setRes(r);
    setSettled(false);
    const t0 = performance.now();
    let lastTick = 0;
    cancelAnimationFrame(raf.current);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 900);
      const e = 1 - (1 - p) ** 3;
      setShown([r.you * e, r.rival * e]);
      if (now - lastTick > 70) { sfx.tick(); lastTick = now; }
      if (p < 1) raf.current = requestAnimationFrame(step);
      else { setSettled(true); b.wallet.release(r.payout); r.multiplier > 1 ? (sfx.win(), showWin('duel', r.multiplier, r.payout)) : r.multiplier === 1 ? sfx.click() : sfx.lose(); }
    };
    raf.current = requestAnimationFrame(step);
  }

  const youLead = settled && res && res.you > res.rival;
  const rivalLead = settled && res && res.rival > res.you;
  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} disabled={b.busy} />
        <div className="stats"><Stat label="Win pays" value={x(1.98)} /><Stat label="Tie" value="Stake back" /></div>
        <button className="rv-btn big-btn" onClick={fight} disabled={b.busy || !settled}>Challenge the rival</button>
        <Err text={b.err} />
        <p className="mut small">You and the house rival each roll 0–100 from your seeds. Higher roll wins.</p>
        <Proof nonce={res?.nonce} />
      </div>
      <div className="stage">
        <div style={{ display: 'grid', gap: 24, justifyItems: 'center', width: '100%' }}>
          <div className="duel">
            <div className={`fighter ${youLead ? 'lead' : ''}`}><div className="giant">{shown[0].toFixed(2)}</div><p>You</p></div>
            <span className="vs">VS</span>
            <div className={`fighter ${rivalLead ? 'lead' : ''}`}><div className="giant">{shown[1].toFixed(2)}</div><p>Rival</p></div>
          </div>
          <p className={`result-note ${youLead ? 'win-text' : rivalLead ? 'lose-text' : 'mut'}`}>
            {res && settled ? (youLead ? 'You take it. 1.98×' : rivalLead ? 'The rival wins this one.' : 'Dead heat. Stake returned.') : 'Who rolls higher?'}
          </p>
        </div>
      </div>
    </div>
  );
}

type Open = { id: number; wager: number; hash: string; name: string };
type Mine = { id: number; wager: number; status: string; hash: string; seed: string | null; client_seed: string | null; creator: string; opponent: string | null; creator_roll: number | null; opponent_roll: number | null; mine_created: number };

function PlayerDuels() {
  const b = useBet();
  const [data, setData] = useState<{ open: Open[]; mine: Mine[] }>({ open: [], mine: [] });
  const [flash, setFlash] = useState<{ you: number; rival: number; vs: string; payout: number } | null>(null);
  const seen = useRef<Set<number> | null>(null); // finished duels already shown; null until the first load
  const name = b.wallet.me?.name;

  async function load() {
    const d = await api<{ open: Open[]; mine: Mine[] }>('/api/duels');
    const done = d.mine.filter(m => m.status === 'done');
    // A challenge of mine that someone accepted since the last look: sound off and refresh the balance.
    const fresh = seen.current ? done.filter(m => m.mine_created && !seen.current!.has(m.id)) : [];
    if (fresh.length) { fresh[0].creator_roll! > fresh[0].opponent_roll! ? sfx.win() : sfx.lose(); b.wallet.reload(); }
    seen.current = new Set(done.map(m => m.id));
    setData(d);
  }
  useEffect(() => { load().catch(() => {}); const t = setInterval(() => load().catch(() => {}), 3000); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(body: Record<string, unknown>) {
    if (b.wallet.me === undefined) return;
    if (!b.wallet.me) return b.wallet.join();
    b.setErr('');
    try {
      const r = await api<{ balance: number; you?: number; rival?: number; vs?: string; payout?: number }>('/api/duels', body);
      b.wallet.setBalance(r.balance);
      if (r.you !== undefined) { setFlash({ you: r.you, rival: r.rival!, vs: r.vs!, payout: r.payout! }); r.you > r.rival! ? sfx.win() : sfx.lose(); }
      else sfx.click();
      await load();
    } catch (e) { b.setErr((e as Error).message); }
  }

  return (
    <div className="game">
      <div className="controls">
        <WagerInput wager={b.wager} setWager={b.setWager} />
        <button className="rv-btn big-btn" onClick={() => act({ action: 'create', wager: b.units })}>Post a challenge</button>
        <Err text={b.err} />
        <p className="mut small">Your stake is held until someone accepts. The winner takes 1.98× the stake; a tie returns both. Your server seed hash is public from the moment you post, and the accepter's client seed completes the roll.</p>
        <Proof />
      </div>
      <div className="stage" style={{ placeItems: 'stretch', alignContent: 'start', gap: 20 }}>
        {flash && (
          <div className="duel" style={{ margin: '0 auto' }}>
            <div className={`fighter ${flash.you > flash.rival ? 'lead' : ''}`}><div className="giant">{flash.you.toFixed(2)}</div><p>You</p></div>
            <span className="vs">VS</span>
            <div className={`fighter ${flash.rival > flash.you ? 'lead' : ''}`}><div className="giant">{flash.rival.toFixed(2)}</div><p>{flash.vs}</p></div>
          </div>
        )}
        <div>
          <h3>Open challenges</h3>
          {!data.open.length ? <p className="empty">No open challenges right now. Post one and wait for a rival.</p> : (
            <div className="duel-cards">
              {data.open.map(d => (
                <div key={d.id} className="rv-card duel-card">
                  <span className="avatar">{d.name[0].toUpperCase()}</span>
                  <span className="who"><b>{d.name}</b><span>{fmt(d.wager)} · hash {d.hash.slice(0, 8)}…</span></span>
                  {d.name === name
                    ? <button className="rv-btn ghost" onClick={() => act({ action: 'cancel', id: d.id })}>Withdraw</button>
                    : <button className="rv-btn" onClick={() => act({ action: 'accept', id: d.id })}>Accept</button>}
                </div>
              ))}
            </div>
          )}
        </div>
        {data.mine.length > 0 && (
          <div>
            <h3>Your duels</h3>
            <div className="scroll">
              <table>
                <thead><tr><th>Duel</th><th>Against</th><th>Stake</th><th>Rolls</th><th>Result</th><th>Seed</th></tr></thead>
                <tbody>{data.mine.map(d => {
                  const meFirst = !!d.mine_created;
                  const mineRoll = meFirst ? d.creator_roll : d.opponent_roll, theirs = meFirst ? d.opponent_roll : d.creator_roll;
                  const vs = meFirst ? d.opponent : d.creator;
                  return (
                    <tr key={d.id}>
                      <td>#{d.id}</td><td>{vs ?? '—'}</td><td>{fmt(d.wager)}</td>
                      <td>{d.status === 'done' ? `${mineRoll!.toFixed(2)} vs ${theirs!.toFixed(2)}` : '—'}</td>
                      <td className={d.status === 'done' && mineRoll! > theirs! ? 'win' : ''}>{d.status === 'open' ? 'Waiting' : d.status === 'cancelled' ? 'Withdrawn' : mineRoll! > theirs! ? 'Won' : mineRoll === theirs ? 'Tie' : 'Lost'}</td>
                      <td className="code">{d.seed ? `${d.seed.slice(0, 10)}… / ${d.client_seed}` : d.hash.slice(0, 10) + '…'}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Duel() {
  const [tab, setTab] = useState<'players' | 'house'>('players');
  return (
    <>
      <div className="tabs" role="tablist" style={{ marginBottom: 14 }}>
        <button role="tab" aria-selected={tab === 'players'} className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>Against players</button>
        <button role="tab" aria-selected={tab === 'house'} className={tab === 'house' ? 'on' : ''} onClick={() => setTab('house')}>Against the house</button>
      </div>
      {tab === 'players' ? <PlayerDuels /> : <HouseDuel />}
    </>
  );
}

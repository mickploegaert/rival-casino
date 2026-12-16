'use client';
import { useEffect, useMemo, useState } from 'react';
import { api, fmt, x } from '@/lib/client';
import { useWallet } from '@/components/Wallet';
import { LevelRing, badgeOf } from '@/components/Level';
import { levelOf, TIERS, xpFor, CHEST_TIERS } from '@/lib/levels';
import { gameBySlug } from '@/lib/games';
import { useRef } from 'react';

type Totals = { bets: number; wagered: number; paid: number; best: number; wins: number };
type Game = Totals & { game: string };
type Bet = { id: number; game: string; wager: number; payout: number; created_at: number };
type Stats = { totals: Totals; games: Game[]; recent: Bet[] };

export default function Profile() {
  const { me, join } = useWallet();
  const [s, setS] = useState<Stats | null>(null);
  const [game, setGame] = useState('all');
  useEffect(() => { if (me) api<Stats>('/api/profile').then(setS).catch(() => {}); }, [me]);

  if (me === null) return <div className="wrap page"><h1>Your stats</h1><button className="rv-btn" onClick={() => join('register')}>Register to track your stats</button></div>;
  const l = levelOf(me?.wagered ?? 0);
  const profit = s ? s.totals.paid - s.totals.wagered : 0;
  const ti = TIERS.findLastIndex(t => l.level >= t.from), nextTier = TIERS[ti + 1];
  const tierProgress = nextTier ? Math.min(1, Math.max(0, (l.xp - xpFor(TIERS[ti].from)) / (xpFor(nextTier.from) - xpFor(TIERS[ti].from)))) : 1;
  return (
    <div className="wrap page profile">
      <section className="panel profile-head">
        {me ? <AvatarEdit /> : <div className="skeleton" style={{ width: 96, height: 96, borderRadius: '50%' }} />}
        <div className="profile-badge" title={`${l.tier} · level ${l.level}`} style={{ backgroundImage: `url(${badgeOf(l.level)})` }}><b>{l.level}</b><small>{l.tier}</small></div>
        <div className="grow">
          <h1>{me?.name ?? <span className="skeleton" style={{ display: 'inline-block', width: 160, height: 36 }} />}</h1>
          <p className="mut"><b style={{ color: l.color }}>{l.tier}</b> · Level {l.level}{l.level < 50 ? ` · ${Math.round(l.next - l.xp).toLocaleString('en')} credits wagered to level ${l.level + 1}` : ' · top level'}</p>
          <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(l.progress * 100)} aria-label="Progress to next level"><span style={{ width: `${l.progress * 100}%`, background: l.color }} /></div>
        </div>
        {nextTier ? (
          <div className="next-tier">
            <img src={`/brand/badge-${nextTier.name.toLowerCase()}.webp`} alt="" />
            <div>
              <small>Next tier</small><b style={{ color: nextTier.color }}>{nextTier.name} at level {nextTier.from}</b>
              <div className="xp-bar thin" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(tierProgress * 100)} aria-label={`Progress to ${nextTier.name}`}><span style={{ width: `${tierProgress * 100}%`, background: nextTier.color }} /></div>
              <small>Unlocks a ×{CHEST_TIERS[ti + 1]} daily chest (now ×{CHEST_TIERS[ti]}) and the {nextTier.name} badge</small>
            </div>
          </div>
        ) : <div className="next-tier"><div><small>Top tier</small><b>Rival · ×{CHEST_TIERS[ti]} daily chest</b></div></div>}
      </section>

      <div className="stat-tiles">
        {[['Total wagered', s && fmt(s.totals.wagered)], ['Profit', s && `${profit >= 0 ? '+' : ''}${fmt(profit)}`], ['Bets', s && s.totals.bets.toLocaleString('en')],
          ['Wins', s && `${s.totals.wins.toLocaleString('en')} (${s.totals.bets ? Math.round((s.totals.wins / s.totals.bets) * 100) : 0}%)`], ['Best multiplier', s && x(s.totals.best)]].map(([k, v]) => (
          <div key={k} className="panel tile"><span>{k}</span>{v ? <b>{v}</b> : <span className="skeleton" style={{ height: 26, width: '70%' }} />}</div>
        ))}
      </div>

      <section className="panel">
        <div className="chart-head">
          <h3>Profit over your last {s?.recent.length ?? ''} bets</h3>
          <div className="chips" role="tablist" aria-label="Game">
            {['all', ...(s?.games.map(g => g.game) ?? [])].map(g => <button key={g} type="button" role="tab" aria-selected={game === g} className={`chip ${game === g ? 'on' : ''}`} onClick={() => setGame(g)}>{g === 'all' ? 'All games' : gameBySlug(g)?.name ?? g}</button>)}
          </div>
        </div>
        {s ? <ProfitChart bets={s.recent.filter(b => game === 'all' || b.game === game)} /> : <div className="skeleton" style={{ height: 260 }} />}
      </section>

      <section className="panel scroll">
        <h3>Per game</h3>
        {s ? (s.games.length ? (
          <table>
            <thead><tr><th>Game</th><th className="r">Bets</th><th className="r">Wagered</th><th className="r">Profit</th><th className="r">Win rate</th><th className="r">Best</th></tr></thead>
            <tbody>{s.games.map(g => (
              <tr key={g.game}><td>{gameBySlug(g.game)?.name ?? g.game}</td><td className="r">{g.bets}</td><td className="r">{fmt(g.wagered)}</td>
                <td className={`r ${g.paid >= g.wagered ? 'win' : ''}`}>{g.paid >= g.wagered ? '+' : ''}{fmt(g.paid - g.wagered)}</td>
                <td className="r">{Math.round((g.wins / g.bets) * 100)}%</td><td className="r">{x(g.best)}</td></tr>))}
            </tbody>
          </table>
        ) : <p className="empty">No bets yet. Play any game and your numbers show up here.</p>) : <div className="skeleton" style={{ height: 160 }} />}
      </section>

      <section className="panel">
        <h3>Levels and badges</h3>
        <p className="mut small">Every credit you wager counts towards your level. Each new level pays a reward in Rewards, and each tier gives a bigger daily chest and its own badge.</p>
        <div className="tier-row">{TIERS.map(t => (
          <div key={t.name} className={`tier-card ${l.level >= t.from ? 'got' : ''}`} style={{ '--tc': t.color } as React.CSSProperties}>
            <img className="tier-badge" src={`/brand/badge-${t.name.toLowerCase()}.webp`} alt="" /><b>{t.name}</b><small>Level {t.from}+ · {xpFor(t.from).toLocaleString('en')} credits</small><small className="tier-perk">Daily chest ×{CHEST_TIERS[TIERS.indexOf(t)]}</small>
          </div>))}
        </div>
      </section>
    </div>
  );
}

/** Cumulative profit line, zero baseline, crosshair tooltip. One series: no legend. */
function ProfitChart({ bets }: { bets: Bet[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = useMemo(() => { let c = 0; return bets.map(b => (c += b.payout - b.wager)); }, [bets]);
  if (pts.length < 2) return <p className="empty">Play a few more bets to see the line.</p>;
  const W = 900, H = 260, P = { l: 64, r: 16, t: 14, b: 26 };
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
  const X = (i: number) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
  const Y = (v: number) => P.t + (1 - (v - lo) / span) * (H - P.t - P.b);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const ticks = [hi, (hi + lo) / 2, lo];
  const h = hover ?? null;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Profit line over ${pts.length} bets, ending at ${fmt(pts.at(-1)!)}`}
        onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round((((e.clientX - r.left) / r.width) * W - P.l) / (W - P.l - P.r) * (pts.length - 1)); setHover(Math.max(0, Math.min(pts.length - 1, i))); }}
        onPointerLeave={() => setHover(null)}>
        {ticks.map((t, i) => <g key={i}><line x1={P.l} x2={W - P.r} y1={Y(t)} y2={Y(t)} className="grid" /><text x={P.l - 8} y={Y(t) + 4} className="axis" textAnchor="end">{fmt(Math.round(t))}</text></g>)}
        <line x1={P.l} x2={W - P.r} y1={Y(0)} y2={Y(0)} className="zero" />
        <path d={d} className="line" />
        {h !== null && <g><line x1={X(h)} x2={X(h)} y1={P.t} y2={H - P.b} className="cross" /><circle cx={X(h)} cy={Y(pts[h])} r={5} className="dot-mark" /></g>}
        <text x={P.l} y={H - 6} className="axis">Oldest</text><text x={W - P.r} y={H - 6} className="axis" textAnchor="end">Latest</text>
      </svg>
      {h !== null && (
        <div className="tip" style={{ left: `${(X(h) / W) * 100}%` }}>
          <b>{pts[h] >= 0 ? '+' : ''}{fmt(pts[h])}</b>
          <span>Bet {h + 1} · {gameBySlug(bets[h].game)?.name ?? bets[h].game} · {bets[h].payout > bets[h].wager ? 'won' : 'lost'} {fmt(Math.abs(bets[h].payout - bets[h].wager))}</span>
        </div>
      )}
    </div>
  );
}

/** Profile picture: shrunk to 160×160 WebP in the browser, then stored on the server. */
function AvatarEdit() {
  const { me, reload } = useWallet();
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function pick(f: File | undefined) {
    if (!f) return;
    setErr(''); setBusy(true);
    try {
      const img = await createImageBitmap(f);
      const c = document.createElement('canvas'); c.width = c.height = 160;
      const s = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160); // centre crop
      await api('/api/profile', { avatar: c.toDataURL('image/webp', 0.85) });
      reload();
    } catch (e) { setErr((e as Error).message || 'Could not read that picture'); }
    finally { setBusy(false); if (file.current) file.current.value = ''; }
  }
  async function remove() { setBusy(true); try { await api('/api/profile', { avatar: null }); reload(); } finally { setBusy(false); } }
  if (!me) return null;
  return (
    <div className="avatar-edit">
      <button type="button" className="avatar-btn" onClick={() => file.current?.click()} disabled={busy} aria-label="Change profile picture">
        <LevelRing wagered={me.wagered} name={me.name} src={me.avatar} size={96} />
        <span className="avatar-cam">{busy ? '…' : 'Change'}</span>
      </button>
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => pick(e.target.files?.[0])} />
      {me.avatar && <button type="button" className="link-btn small" onClick={remove} disabled={busy}>Remove picture</button>}
      {err && <p className="err small">{err}</p>}
    </div>
  );
}

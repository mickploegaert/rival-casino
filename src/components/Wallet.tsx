'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/client';

export type Me = { name: string; balance: number; clientSeed: string; nonce: number; seedHash: string };
type Wallet = {
  me: Me | null | undefined; // undefined while loading
  shown: number; // balance minus payouts still animating
  setBalance: (units: number) => void;
  hold: (units: number) => void;
  release: (units: number) => void;
  reload: () => Promise<void>;
  join: () => void;
};

const Ctx = createContext<Wallet>(null!);
export const useWallet = () => useContext(Ctx);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>();
  const [held, setHeld] = useState(0);
  const [joining, setJoining] = useState(false);
  const reload = useCallback(async () => { setMe((await api<{ user: Me | null }>('/api/me')).user); }, []);
  useEffect(() => { reload().catch(() => setMe(null)); }, [reload]);

  const value: Wallet = {
    me,
    shown: (me?.balance ?? 0) - held,
    setBalance: units => setMe(m => m && { ...m, balance: units }),
    hold: units => setHeld(h => h + units),
    release: units => setHeld(h => h - units),
    reload,
    join: () => setJoining(true),
  };
  return (
    <Ctx.Provider value={value}>
      {children}
      {joining && <JoinDialog onClose={() => setJoining(false)} onDone={reload} />}
    </Ctx.Provider>
  );
}

function JoinDialog({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try { await api('/api/account', { name }); await onDone(); onClose(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="scrim" onClick={onClose}>
      <form className="dialog" onClick={e => e.stopPropagation()} onSubmit={submit} aria-labelledby="join-title">
        <img src="/brand/rival-mark.svg" alt="" width={40} height={44} />
        <h2 id="join-title">Play free</h2>
        <p className="mut">Pick a name and get 10,000 virtual credits. Credits have no cash value and can never be bought or withdrawn.</p>
        <label htmlFor="join-name">Username</label>
        <input id="join-name" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={16} placeholder="nightshift" autoComplete="off" />
        {err && <p className="err" role="alert">{err}</p>}
        <label className="check"><input type="checkbox" required id="join-age" /> I am 18 or older</label>
        <button className="rv-btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
    </div>
  );
}

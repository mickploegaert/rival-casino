'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';

export type Me = { name: string; balance: number; clientSeed: string; nonce: number; seedHash: string; hasPassword: boolean; pausedUntil: number; wagered: number; avatar: string | null; admin?: boolean };
type Mode = 'register' | 'login';
type Wallet = {
  me: Me | null | undefined; // undefined while loading
  shown: number; // balance minus payouts still animating
  setBalance: (units: number) => void;
  hold: (units: number) => void;
  release: (units: number) => void;
  reload: () => Promise<void>;
  join: (mode?: Mode) => void;
};

const Ctx = createContext<Wallet>(null!);
export const useWallet = () => useContext(Ctx);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>();
  const [held, setHeld] = useState(0);
  const [dialog, setDialog] = useState<Mode | null>(null);
  const reload = useCallback(async () => { setMe((await api<{ user: Me | null }>('/api/me')).user); }, []);
  useEffect(() => { reload().catch(() => setMe(null)); }, [reload]);
  const fresh = useRef<ReturnType<typeof setTimeout>>(undefined); // after a burst of bets, refresh once so wagered (the level) stays current

  const value: Wallet = {
    me,
    shown: (me?.balance ?? 0) - held,
    setBalance: units => { setMe(m => m && { ...m, balance: units }); clearTimeout(fresh.current); fresh.current = setTimeout(() => reload().catch(() => {}), 2500); },
    hold: units => setHeld(h => h + units),
    release: units => setHeld(h => h - units),
    reload,
    join: (mode = 'register') => setDialog(mode),
  };
  return (
    <Ctx.Provider value={value}>
      {children}
      {dialog && <AccountDialog mode={dialog} setMode={setDialog} onClose={() => setDialog(null)} onDone={reload} />}
    </Ctx.Provider>
  );
}

function AccountDialog({ mode, setMode, onClose, onDone }: { mode: Mode; setMode: (m: Mode) => void; onClose: () => void; onDone: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try { await api('/api/account', { action: mode, name, password }); await onDone(); onClose(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="scrim" onClick={onClose}>
      <form className="dialog" onClick={e => e.stopPropagation()} onSubmit={submit} aria-labelledby="acct-title" role="dialog" aria-modal="true">
        <div className="dialog-art"><img src="/brand/rival-logo.webp" alt="RIVAL" /></div>
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Register</button>
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Sign in</button>
        </div>
        <h2 id="acct-title">{mode === 'register' ? 'Join RIVAL' : 'Welcome back'}</h2>
        {mode === 'register' && <p className="mut">Get 10,000 virtual credits. Credits have no cash value and can never be bought or withdrawn.</p>}
        <div>
          <label htmlFor="acct-name">Username</label>
          <input id="acct-name" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={16} autoComplete="username" />
        </div>
        <div>
          <label htmlFor="acct-pass">Password</label>
          <input id="acct-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'At least 8 characters' : ''} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        {mode === 'register' && <label className="check"><input type="checkbox" required id="acct-age" /> I am 18 or older</label>}
        <button className="rv-btn big-btn" disabled={busy}>{busy ? 'One moment…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
      </form>
    </div>
  );
}

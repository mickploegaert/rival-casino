'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useWallet } from '@/components/Wallet';

type M = { id: number; text: string; hidden: number; created_at: number; name: string; muted_until: number };

/** Chat moderation for the names in RIVAL_ADMINS: hide or restore messages, mute players. */
export default function Admin() {
  const { me } = useWallet();
  const [q, setQ] = useState('');
  const [list, setList] = useState<M[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [msg, setMsg] = useState('');
  const load = (query = q) => api<{ messages: M[] }>(`/api/admin?q=${encodeURIComponent(query)}`).then(r => { setList(r.messages); setSel([]); }).catch(e => setMsg((e as Error).message));
  useEffect(() => { if (me) load(''); }, [me?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (body: Record<string, unknown>, done: string) => {
    try { await api('/api/admin', body); setMsg(done); await load(); } catch (e) { setMsg((e as Error).message); }
  };
  const mute = (name: string, minutes: number) => run({ action: 'mute', name, minutes }, minutes ? `${name} muted for ${minutes >= 1440 ? `${minutes / 1440} day(s)` : `${minutes} minutes`}` : `${name} can chat again`);
  if (me === undefined) return null;
  if (!me?.admin) return <section className="admin"><h1>Admin</h1><p className="mut">This page is for the site's admins. Add your name to RIVAL_ADMINS on the server to get in.</p></section>;
  const toggle = (id: number) => setSel(l => l.includes(id) ? l.filter(x => x !== id) : [...l, id]);
  return (
    <section className="admin">
      <h1>Chat moderation</h1>
      <form className="admin-bar" onSubmit={e => { e.preventDefault(); load(); }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search text or player name" aria-label="Search messages" />
        <button className="rv-btn" type="submit">Search</button>
        <button className="rv-btn ghost" type="button" disabled={!list.some(m => !m.hidden)} onClick={() => setSel(list.filter(m => !m.hidden).map(m => m.id))}>Select all shown</button>
        <button className="rv-btn danger" type="button" disabled={!sel.length} onClick={() => run({ action: 'hide', ids: sel }, `${sel.length} hidden`)}>Hide {sel.length || ''}</button>
        <button className="rv-btn ghost" type="button" disabled={!sel.length} onClick={() => run({ action: 'unhide', ids: sel }, `${sel.length} restored`)}>Restore</button>
      </form>
      {msg && <p className="mut small" role="status">{msg}</p>}
      <div className="admin-list">
        {list.map(m => (
          <div key={m.id} className={`admin-row ${m.hidden ? 'hidden' : ''}`}>
            <input type="checkbox" checked={sel.includes(m.id)} onChange={() => toggle(m.id)} aria-label={`Select message ${m.id}`} />
            <span className="mut small">{new Date(m.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            <b>{m.name}</b>
            <span className="admin-text">{m.text}{m.hidden ? <em> · hidden</em> : null}</span>
            <span className="admin-acts">
              {m.muted_until > Date.now()
                ? <button type="button" className="rv-btn ghost" onClick={() => mute(m.name, 0)}>Unmute</button>
                : <><button type="button" className="rv-btn ghost" onClick={() => mute(m.name, 30)}>Mute 30m</button><button type="button" className="rv-btn ghost" onClick={() => mute(m.name, 1440)}>Mute 24h</button></>}
            </span>
          </div>
        ))}
        {!list.length && <p className="mut">No messages.</p>}
      </div>
    </section>
  );
}

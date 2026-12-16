'use client';
import { useEffect, useRef, useState } from 'react';
import { showProfile } from './Rewards';
import { useWallet } from './Wallet';
import { Icon, Btc } from './icons';
import Link from 'next/link';
import { api, fmt } from '@/lib/client';
import { gameBySlug, artOf } from '@/lib/games';
import { LevelBadge } from './Level';

type Msg = { id: number; avatar: string | null; name: string; text: string; kind: 'msg' | 'win' | 'tip' | 'rain'; meta: any; level: number; color: string; reply_to: number | null; reply_name: string | null; reply_text: string | null; created_at: number };

const short = (units: number) => { const c = units / 100; return c >= 1e6 ? `${(c / 1e6).toFixed(1)}M` : c >= 1e3 ? `${(c / 1e3).toFixed(1)}K` : c.toFixed(2); };
const mult = (m: number) => `${m >= 100 ? Math.round(m).toLocaleString('en') : m.toFixed(2)}×`;
type Feed = { messages: Msg[]; hidden: number[]; online: number; announcement: string };

const clientId = () => {
  try {
    let id = localStorage.getItem('rival-client');
    if (!id) localStorage.setItem('rival-client', (id = Math.random().toString(36).slice(2, 14).padEnd(10, '0')));
    return id;
  } catch { return ''; }
};

export function ChatSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, join, setBalance } = useWallet();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [online, setOnline] = useState(0);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Msg | null>(null);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const known = useRef<number[]>([]);

  useEffect(() => { try { setShowNote(localStorage.getItem('rival-note') !== '1'); } catch {} }, []);

  useEffect(() => {
    if (!open) return;
    let on = true;
    const id = clientId();
    const load = async () => {
      try {
        const f = await api<Feed>(`/api/chat?after=${last.current}&client=${id}&known=${known.current.slice(-50).join(',')}`);
        if (!on) return;
        setOnline(f.online);
        setLoaded(true);
        setNote(f.announcement);
        setMsgs(m => {
          const next = [...m.filter(x => !f.hidden.includes(x.id)), ...f.messages.filter(x => !m.some(y => y.id === x.id))].slice(-100);
          known.current = next.map(x => x.id);
          last.current = next.at(-1)?.id ?? last.current;
          return next;
        });
      } catch {}
    };
    load();
    const t = setInterval(load, 2500);
    return () => { on = false; clearInterval(t); };
  }, [open]);

  // Keep the view pinned to the newest message unless the reader scrolled up; then offer a jump button.
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = list.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight;
  }, [msgs]);
  const onScroll = () => { const el = list.current; if (el) setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 200); };
  // While scrolled up: count what arrived since, and whether someone mentioned you.
  const seen = useRef(0);
  useEffect(() => { if (!away) seen.current = msgs.at(-1)?.id ?? 0; }, [away, msgs]);
  const unseen = away ? msgs.filter(m => m.id > seen.current) : [];
  const mentionsMe = (m: Msg) => !!me && m.kind === 'msg' && m.name !== me.name && (m.reply_name === me.name || new RegExp(`@${me.name}\\b`, 'i').test(m.text));
  const withMentions = (t: string) => t.split(/(@[A-Za-z0-9_]+)/).map((part, i) => (i % 2 ? <b key={i} className={`at ${me && part.slice(1).toLowerCase() === me.name.toLowerCase() ? 'me' : ''}`}>{part}</b> : part));
  const toBottom = () => list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });

  useEffect(() => { if (wait > 0) { const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); } }, [wait]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || (wait && !text.trim().startsWith('/'))) return;
    setErr('');
    const tipCmd = text.trim().match(/^\/tip\s+@?(\S+)\s+([\d.]+)$/i), rainCmd = text.trim().match(/^\/rain\s+([\d.]+)$/i);
    if (text.trim().startsWith('/') && !tipCmd && !rainCmd) return setErr('Use /tip name amount or /rain amount');
    try {
      if (tipCmd || rainCmd) {
        const r = await api<{ balance: number; people?: number }>('/api/chat', tipCmd ? { action: 'tip', to: tipCmd[1], amount: Number(tipCmd[2]) } : { action: 'rain', amount: Number(rainCmd![1]) });
        setBalance(r.balance); setText('');
        return;
      }
      const r = await api<{ muted?: number }>('/api/chat', { text, replyTo: reply?.id });
      setText(''); setReply(null); setWait(3);
      if (r.muted) return setErr('No begging. You are muted for 30 minutes.');
      last.current = Math.max(0, last.current); // next poll picks it up
      const f = await api<Feed>(`/api/chat?after=${last.current}`);
      setMsgs(m => [...m, ...f.messages.filter(x => !m.some(y => y.id === x.id))].slice(-100));
      last.current = f.messages.at(-1)?.id ?? last.current;
    } catch (e) { setErr((e as Error).message); }
  }
  async function report(m: Msg) {
    if (!me) return join('login');
    if (!confirm(`Report this message from ${m.name}? Three reports hide it for everyone.`)) return;
    try { const r = await api<{ hidden: boolean }>('/api/chat', { action: 'report', id: m.id }); setErr(r.hidden ? 'Message hidden. Thanks for reporting.' : 'Reported. Thanks.'); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <aside className={`chat ${open ? 'open' : ''}`} aria-label="Live chat" aria-hidden={!open} inert={!open}>
      <header className="chat-head">
        <b>Chat</b>
        <span className="online"><i aria-hidden="true" />{online} online</span>
        <button type="button" className="icon-btn" aria-label="Close chat" onClick={onClose}><Icon name="close" size={18} /></button>
      </header>
      {showNote && note && (
        <div className="chat-note">
          <span>{note}</span>
          <button type="button" aria-label="Dismiss" onClick={() => { setShowNote(false); try { localStorage.setItem('rival-note', '1'); } catch {} }}><Icon name="close" size={14} /></button>
        </div>
      )}
      <div className="chat-list" ref={list} role="log" aria-live="polite" onScroll={onScroll}>
        {!loaded && Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton chat-skel" style={{ width: `${60 + ((i * 37) % 35)}%` }} />)}
        {loaded && !msgs.length && <p className="empty">No messages yet. Say hi.</p>}
        {msgs.map(m => m.kind === 'win' && (m.meta.game === 'chest' || m.meta.game === 'weekly') ? (
          <button type="button" key={m.id} className="chat-line win-line chest-line" onClick={() => dispatchEvent(new Event('rv:rewards'))}>
            <img className="win-art" src="/games/3d/chest-gold-open.webp" alt="" />
            <span className="win-text"><span><b className="who-link" onClick={e => { e.stopPropagation(); showProfile(m.name); }}>{m.name}</b> opened a {m.meta.game === 'weekly' ? 'weekly' : 'daily'} chest</span><span className="win-nums"><b className="amt"><Btc size={12} />${short(m.meta.payout)}</b></span></span>
          </button>
        ) : m.kind === 'win' ? (
          <Link key={m.id} href={`/games/${m.meta.game}`} className="chat-line win-line">
            <img className="win-art" src={artOf(m.meta.game)} alt="" />
            <span className="win-text"><span><b className="who-link" onClick={() => showProfile(m.name)}>{m.name}</b> won on {gameBySlug(m.meta.game)?.name ?? m.meta.game}</span><span className="win-nums"><b className="amt"><Btc size={12} />${short(m.meta.payout)}</b><span className="mult">{mult(m.meta.multiplier)}</span></span></span>
          </Link>
        ) : m.kind === 'tip' ? (
          <p key={m.id} className="chat-line tip-line"><b>@{m.name}</b> tipped <b>@{m.meta.to}</b> <b className="amt">{fmt(m.meta.amount)}</b></p>
        ) : m.kind === 'rain' ? (
          <p key={m.id} className="chat-line rain-line"><span className="tick" aria-hidden="true">☂</span><span><b>@{m.name}</b> made it rain <b className="amt">{fmt(m.meta.amount)}</b> on {m.meta.people} chatter{m.meta.people === 1 ? '' : 's'} ({fmt(m.meta.each)} each)</span></p>
        ) : (
          <div key={m.id} className={`chat-msg ${me && m.name === me.name ? 'mine' : ''} ${mentionsMe(m) ? 'mention' : ''}`}>
            {m.reply_name && <p className="quote">↪ @{m.reply_name}: {m.reply_text}</p>}
            <p className="msg-line" title={new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}>
              {m.avatar && <img className="chat-av" src={m.avatar} alt="" />}<LevelBadge level={m.level} color={m.color} /><button type="button" className="who" style={{ color: m.color }} onClick={() => showProfile(m.name)} title={`View ${m.name}`}>{m.name}:</button> {withMentions(m.text)}
            </p>
            <div className="msg-acts">
              {me && <button type="button" onClick={() => setReply(m)} aria-label={`Reply to ${m.name}`}>Reply</button>}
              {me && m.name !== me.name && <button type="button" onClick={() => setText(`/tip ${m.name} `)} aria-label={`Tip ${m.name}`}>Tip</button>}
              {(!me || m.name !== me.name) && <button type="button" onClick={() => report(m)} aria-label={`Report message from ${m.name}`}>Report</button>}
            </div>
          </div>
        ))}
      </div>
      {away && <button type="button" className={`chat-jump ${unseen.some(mentionsMe) ? 'at-me' : ''}`} onClick={toBottom}>{unseen.length ? `${unseen.length} new message${unseen.length === 1 ? '' : 's'}` : 'Back to latest'}{unseen.some(mentionsMe) ? ' · you were mentioned' : ''} ↓</button>}
      <form className="chat-form" onSubmit={send}>
        {reply && <p className="replying">Replying to <b>{reply.name}</b> <button type="button" onClick={() => setReply(null)} aria-label="Cancel reply"><Icon name="close" size={12} /></button></p>}
        {err && <p className="err small" role="status">{err}</p>}
        {me ? (
          <div className="chat-input">
            <input key="member" aria-label="Message" maxLength={200} placeholder={wait ? `Slow mode: ${wait}s` : 'Say something nice'} value={text} onChange={e => setText(e.target.value)} />
            <button type="submit" className="rv-btn" disabled={!text.trim() || (wait > 0 && !text.trim().startsWith('/'))} aria-label="Send"><Icon name="send" size={18} /></button>
          </div>
        ) : (
          <div className="chat-input">
            <input key="guest" disabled placeholder="Login to chat" aria-label="Login to chat" />
            <button type="button" className="rv-btn" onClick={() => join('login')} aria-label="Login to chat"><Icon name="send" size={18} /></button>
          </div>
        )}
        {me && <div className="chat-tools">
          <button type="button" onClick={() => setText('/tip @')}>Tip</button>
          <button type="button" onClick={() => setText('/rain ')}>Rain</button>
          <span className="chat-rules">Slow mode 3s · no links · no begging</span>
        </div>}
        {!me && <p className="chat-rules">Slow mode 3s · 200 characters · no begging</p>}
      </form>
    </aside>
  );
}

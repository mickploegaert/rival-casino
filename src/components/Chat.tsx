'use client';
import { useEffect, useRef, useState } from 'react';
import { useWallet } from './Wallet';
import { Icon } from './icons';
import { api } from '@/lib/client';

type Msg = { id: number; name: string; text: string; reply_to: number | null; reply_name: string | null; reply_text: string | null; created_at: number };
type Feed = { messages: Msg[]; hidden: number[]; online: number; announcement: string };

const clientId = () => {
  try {
    let id = localStorage.getItem('rival-client');
    if (!id) localStorage.setItem('rival-client', (id = Math.random().toString(36).slice(2, 14).padEnd(10, '0')));
    return id;
  } catch { return ''; }
};

export function ChatSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, join } = useWallet();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [online, setOnline] = useState(0);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Msg | null>(null);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);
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

  // Keep the view pinned to the newest message unless the reader scrolled up.
  useEffect(() => {
    const el = list.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  useEffect(() => { if (wait > 0) { const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); } }, [wait]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || wait) return;
    setErr('');
    try {
      await api('/api/chat', { text, replyTo: reply?.id });
      setText(''); setReply(null); setWait(3);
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
      <div className="chat-list" ref={list} role="log" aria-live="polite">
        {!msgs.length && <p className="empty">No messages yet. Say hi.</p>}
        {msgs.map(m => (
          <div key={m.id} className={`chat-msg ${me && m.name === me.name ? 'mine' : ''}`}>
            {m.reply_name && <p className="quote">↪ <b>{m.reply_name}</b> {m.reply_text}</p>}
            <p><span className="who">{m.name}</span> {m.text}</p>
            <div className="msg-acts">
              {me && <button type="button" onClick={() => setReply(m)} aria-label={`Reply to ${m.name}`}>Reply</button>}
              {(!me || m.name !== me.name) && <button type="button" onClick={() => report(m)} aria-label={`Report message from ${m.name}`}>Report</button>}
            </div>
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={send}>
        {reply && <p className="replying">Replying to <b>{reply.name}</b> <button type="button" onClick={() => setReply(null)} aria-label="Cancel reply"><Icon name="close" size={12} /></button></p>}
        {err && <p className="err small" role="status">{err}</p>}
        {me ? (
          <div className="chat-input">
            <input aria-label="Message" maxLength={200} placeholder={wait ? `Slow mode: ${wait}s` : 'Say something nice'} value={text} onChange={e => setText(e.target.value)} />
            <button type="submit" className="rv-btn" disabled={!text.trim() || wait > 0} aria-label="Send"><Icon name="send" size={18} /></button>
          </div>
        ) : (
          <div className="chat-input">
            <input disabled placeholder="Login to chat" aria-label="Login to chat" />
            <button type="button" className="rv-btn" onClick={() => join('login')} aria-label="Login to chat"><Icon name="send" size={18} /></button>
          </div>
        )}
        <p className="chat-rules">Slow mode 3s · 200 characters · no links</p>
      </form>
    </aside>
  );
}

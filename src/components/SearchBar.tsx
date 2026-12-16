'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GAMES, artOf } from '@/lib/games';
import { SLOTS, studioOf, thumbOf } from '@/lib/slots';
import { Icon } from './icons';

/** Originals search on the Originals page; arrows move through results, Enter opens one. */
export function SearchBar() {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const t = q.trim().toLowerCase();
  const hits = t ? GAMES.filter(g => [g.name, g.line, ...g.tags].join(' ').toLowerCase().includes(t)) : [];
  const go = (slug: string) => { setQ(''); router.push(`/games/${slug}`); };
  return (
    <div className="search">
      <Icon name="search" size={18} />
      <input ref={input} type="search" placeholder="Search games" aria-label="Search games" value={q} role="combobox" aria-expanded={!!hits.length} aria-controls="search-hits"
        onChange={e => { setQ(e.target.value); setSel(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, hits.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); }
          if (e.key === 'Enter' && hits[sel]) go(hits[sel].slug);
          if (e.key === 'Escape') setQ('');
        }} />
      {t && (
        <ul className="search-hits" id="search-hits" role="listbox">
          {hits.length ? hits.map((g, i) => (
            <li key={g.slug} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onMouseDown={() => go(g.slug)}>
              <img src={artOf(g.slug)} alt="" /><span><b>{g.name}</b><small>{g.line}</small></span>
            </li>
          )) : <li className="none">No game matches “{q}”.</li>}
        </ul>
      )}
    </div>
  );
}

type Hit = { key: string; name: string; line: string; img: string; href: string };
const ORIGINAL_HITS: Hit[] = GAMES.map(g => ({ key: g.slug, name: g.name, line: `RIVAL Originals · ${g.line}`, img: artOf(g.slug), href: `/games/${g.slug}` }));
const SLOT_HITS: Hit[] = SLOTS.map(g => ({ key: g.s, name: g.n, line: studioOf(g), img: thumbOf(g), href: `/casino/${g.s}` }));

/** Search over every game, Originals first then all studio slots: Ctrl+K / Cmd+K or the search button opens it. */
export function SearchModal() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const router = useRouter();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true); } };
    const on = () => setOpen(true);
    addEventListener('keydown', key); addEventListener('rv:search', on);
    return () => { removeEventListener('keydown', key); removeEventListener('rv:search', on); };
  }, []);
  if (!open) return null;
  const t = q.trim().toLowerCase();
  const hits = (t ? [...ORIGINAL_HITS, ...SLOT_HITS].filter(h => `${h.name} ${h.line}`.toLowerCase().includes(t)) : ORIGINAL_HITS).slice(0, 30);
  const close = () => { setOpen(false); setQ(''); setSel(0); };
  const go = (h: Hit) => { close(); router.push(h.href); };
  return (
    <div className="scrim search-scrim" onClick={close}>
      <div className="search-modal" role="dialog" aria-modal="true" aria-label="Search games" onClick={e => e.stopPropagation()}>
        <div className="search">
          <Icon name="search" size={18} />
          <input autoFocus type="search" placeholder={`Search ${GAMES.length + SLOTS.length} games and studios`} aria-label="Search games" value={q} role="combobox" aria-expanded aria-controls="search-modal-hits"
            onChange={e => { setQ(e.target.value); setSel(0); }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, hits.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); }
              if (e.key === 'Enter' && hits[sel]) go(hits[sel]);
              if (e.key === 'Escape') close();
            }} />
          <kbd>Esc</kbd>
        </div>
        <p className="search-head mut small">{t ? `${hits.length === 30 ? '30+' : hits.length} results` : 'RIVAL Originals'}</p>
        <ul className="search-grid" id="search-modal-hits" role="listbox">
          {hits.length ? hits.map((h, i) => (
            <li key={h.key} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => go(h)}>
              <img src={h.img} alt="" loading="lazy" /><b>{h.name}</b><small>{h.line}</small>
            </li>
          )) : <li className="none">No game matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}

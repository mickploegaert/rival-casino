'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GAMES } from '@/lib/games';
import { Icon } from './icons';

/** Game search with a Ctrl+K / Cmd+K shortcut; arrows move through results, Enter opens one. */
export function SearchBar() {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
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
      <kbd>Ctrl K</kbd>
      {t && (
        <ul className="search-hits" id="search-hits" role="listbox">
          {hits.length ? hits.map((g, i) => (
            <li key={g.slug} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onMouseDown={() => go(g.slug)}>
              <img src={`/games/${g.slug}.svg`} alt="" /><span><b>{g.name}</b><small>{g.line}</small></span>
            </li>
          )) : <li className="none">No game matches “{q}”.</li>}
        </ul>
      )}
    </div>
  );
}

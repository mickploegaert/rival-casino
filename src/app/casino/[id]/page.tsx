'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/client';

export default function SlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const name = useSearchParams().get('name') ?? 'Demo slot';
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api<{ url: string }>(`/api/casino/${id}`).then(r => setUrl(r.url)).catch(e => setErr((e as Error).message)); }, [id]);
  return (
    <div className="game-page">
      <div className="game-title"><Link href="/casino" className="mut small">← Casino</Link><h1>{name}</h1><span className="tag">Fun play only</span></div>
      <div className="slot-frame">
        {err ? <p className="empty">{err}</p> : url ? <iframe src={url} title={name} allow="fullscreen; autoplay" allowFullScreen /> : <div className="skeleton slot-skel" />}
      </div>
      <p className="small mut">Demo game from the studio through SlotsLaunch, with the studio&apos;s play money. Your RIVAL balance is not used. 18+.</p>
    </div>
  );
}

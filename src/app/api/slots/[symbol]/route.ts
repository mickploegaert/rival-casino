import { slotBySymbol, demoUrl } from '@/lib/slots';

export const dynamic = 'force-dynamic';

/**
 * The only way a slot opens: the symbol must be in our catalogue, so nobody can use RIVAL to frame
 * an arbitrary URL or a game we did not list. The browser is sent on to the studio's demo launcher.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const g = /^[a-z0-9_]{3,40}$/i.test(symbol) ? slotBySymbol(symbol) : undefined;
  if (!g) return Response.json({ error: 'Unknown slot' }, { status: 404 });
  let version = '';
  if (g.p === 'hs') {
    try {
      const r = await fetch(`https://static-live.hacksawgaming.com/${g.s}/version.json`, { signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
      version = String((await r.json()).version ?? '');
    } catch { /* handled below */ }
    if (!/^[\d.]+$/.test(version)) return Response.json({ error: 'Hacksaw did not answer' }, { status: 502 });
  }
  return new Response(null, { status: 302, headers: { location: demoUrl(g, version), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

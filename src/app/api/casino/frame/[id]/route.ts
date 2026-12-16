import { configured, iframeUrl } from '@/server/slotslaunch.ts';
import { injectBase, rewriteLocation, rewriteSlotUrls } from '@/server/slot-proxy.ts';

export const dynamic = 'force-dynamic';

/** Opens a demo slot. The browser only ever sees our address; the signed SlotsLaunch URL stays here. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: 'Unknown game' }, { status: 400 });
  if (!configured()) return Response.json({ error: 'SlotsLaunch keys are not set' }, { status: 503 });
  const signed = iframeUrl(id);
  let upstream: Response;
  try {
    upstream = await fetch(signed, { redirect: 'manual', headers: { accept: 'text/html', 'user-agent': req.headers.get('user-agent') ?? 'Mozilla/5.0' } });
  } catch (e) { console.error(e); return Response.json({ error: 'The slot did not answer' }, { status: 502 }); }
  if (upstream.status >= 300 && upstream.status < 400) {
    const next = rewriteLocation(upstream.headers.get('location') ?? '', signed);
    if (!next) return Response.json({ error: 'The slot sent us somewhere else' }, { status: 502 });
    return Response.redirect(new URL(next, req.url), 302);
  }
  const type = upstream.headers.get('content-type') ?? 'text/html';
  if (!/text\/|javascript|json/.test(type))
    return new Response(upstream.body, { status: upstream.status, headers: { 'content-type': type, 'cache-control': 'no-store' } });
  let text = rewriteSlotUrls(await upstream.text(), new URL(signed).hostname);
  if (/html/.test(type)) text = injectBase(text, signed);
  return new Response(text, { status: upstream.status, headers: { 'content-type': type, 'cache-control': 'no-store' } });
}

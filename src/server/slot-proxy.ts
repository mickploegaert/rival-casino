// The browser talks to us; we fetch SlotsLaunch and Pragmatic. The signed token stays on the server.
const SLOT_HOST = /^(?:[a-z0-9-]+\.)*(?:slotslaunch\.com|pragmaticplay\.net|pragmaticplay\.com)$/;
const TEXT = /text\/|javascript|json|xml|svg/;

export const allowedHost = (host: string) => SLOT_HOST.test(host.toLowerCase().replace(/:\d+$/, ''));

/** Same-origin path the iframe and its assets use. */
export function hopPath(absolute: string) {
  const u = new URL(absolute);
  return `/api/casino/hop/${u.host}${u.pathname}${u.search}`;
}

/** Resolves a redirect against the page we fetched. Null when it leaves the slot hosts. */
export function rewriteLocation(location: string, from: string) {
  const abs = new URL(location, from);
  return allowedHost(abs.hostname) ? hopPath(abs.href) : null;
}

/** Points absolute and root-relative slot URLs at the hop, and leaves every other host alone. */
export function rewriteSlotUrls(text: string, pageHost: string) {
  let out = text.replace(/https?:\\\/\\\/([a-z0-9.-]+)((?:\\\/[^"'\\\s]*)*)/gi, (full, host: string, rest: string) => {
    if (!allowedHost(host)) return full;
    return `/api/casino/hop/${host}${rest.replace(/\\\//g, '/')}`.replace(/\//g, '\\/');
  });
  out = out.replace(/https?:\/\/([a-z0-9.-]+)([^"'\\\s<)]*)/gi, (full, host: string, rest: string) =>
    allowedHost(host) ? `/api/casino/hop/${host}${rest}` : full);
  out = out.replace(/(["'(])\/\/([a-z0-9.-]+)([^"'\\\s<)]*)/g, (full, q: string, host: string, rest: string) =>
    allowedHost(host) ? `${q}/api/casino/hop/${host}${rest}` : full);
  if (allowedHost(pageHost))
    out = out.replace(/(["'(])\/(?!\/|api\/casino\/hop\/)/g, `$1/api/casino/hop/${pageHost}/`);
  return out;
}

/** Relative URLs in a slotslaunch HTML shell resolve under the hop, not under /api/casino/frame. */
export function injectBase(html: string, pageUrl: string) {
  const u = new URL(pageUrl);
  const dir = u.pathname.endsWith('/') ? u.pathname : u.pathname.replace(/\/[^/]*$/, '/');
  const base = `<base href="/api/casino/hop/${u.host}${dir}">`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => `${m}${base}`) : base + html;
}

export function rewriteCookie(cookie: string, host: string) {
  const [pair, ...attrs] = cookie.split(';').map(s => s.trim()).filter(Boolean);
  const keep = attrs.filter(a => !/^domain=/i.test(a) && !/^path=/i.test(a));
  return [pair, `Path=/api/casino/hop/${host}`, ...keep].join('; ');
}

function copyCookies(upstream: Response, out: Headers, host: string) {
  for (const c of upstream.headers.getSetCookie?.() ?? []) out.append('set-cookie', rewriteCookie(c, host));
}

/** Forwards one hop request to the slot host and rewrites the answer so the next request comes back here. */
export async function proxySlot(req: Request, parts: string[]): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST')
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  const host = (parts[0] ?? '').toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host) || !allowedHost(host))
    return Response.json({ error: 'That address is not a demo slot' }, { status: 400 });
  const target = new URL(`https://${host}/${parts.slice(1).join('/')}`);
  target.search = new URL(req.url).search;
  if (target.hostname !== host) return Response.json({ error: 'That address is not a demo slot' }, { status: 400 });

  const headers = new Headers();
  for (const name of ['accept', 'accept-language', 'content-type', 'user-agent']) {
    const v = req.headers.get(name);
    if (v) headers.set(name, v);
  }
  const cookie = (req.headers.get('cookie') ?? '').split(';').map(s => s.trim()).filter(s => s && !s.startsWith('rival_session=')).join('; ');
  if (cookie) headers.set('cookie', cookie);
  headers.set('origin', `https://${host}`);
  headers.set('referer', `https://${host}/`);

  const init: RequestInit & { duplex?: 'half' } = { method: req.method, headers, redirect: 'manual' };
  if (req.method === 'POST') { init.body = req.body; init.duplex = 'half'; }
  let upstream: Response;
  try { upstream = await fetch(target, init); }
  catch (e) { console.error(e); return Response.json({ error: 'The slot did not answer' }, { status: 502 }); }

  const out = new Headers();
  copyCookies(upstream, out, host);
  if (upstream.status >= 300 && upstream.status < 400) {
    const next = rewriteLocation(upstream.headers.get('location') ?? '', target.href);
    if (!next) return Response.json({ error: 'The slot sent us somewhere else' }, { status: 502 });
    out.set('location', new URL(next, req.url).href);
    return new Response(null, { status: upstream.status, headers: out });
  }
  const type = upstream.headers.get('content-type') ?? '';
  const cache = upstream.headers.get('cache-control');
  if (cache) out.set('cache-control', cache);
  if (type) out.set('content-type', type);
  if (TEXT.test(type)) return new Response(rewriteSlotUrls(await upstream.text(), host), { status: upstream.status, headers: out });
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

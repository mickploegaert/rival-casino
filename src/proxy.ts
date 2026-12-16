// Geo-blocking hook: requests from a blocked country get a plain "not available" page (pages) or 451 (API).
import { NextResponse, type NextRequest } from 'next/server';
import { COUNTRY_HEADERS, isBlocked } from './lib/compliance';

export function proxy(req: NextRequest) {
  const country = COUNTRY_HEADERS.map(h => req.headers.get(h)).find(Boolean);
  if (!isBlocked(country)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/')) return Response.json({ error: 'RIVAL is not available in your region' }, { status: 451 });
  return NextResponse.rewrite(new URL('/unavailable', req.url));
}

export const config = { matcher: ['/((?!_next/|unavailable|brand/|games/.*\\.svg|.*\\.(?:png|webp|svg|ico)$).*)'] };

import { proxySlot } from '@/server/slot-proxy.ts';

export const dynamic = 'force-dynamic';

/** Proxy for SlotsLaunch and Pragmatic demo assets, pages and game posts. */
async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return proxySlot(req, (await ctx.params).path);
}
export const GET = handle;
export const HEAD = handle;
export const POST = handle;

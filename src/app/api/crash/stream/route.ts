import { snapshot, startLoop } from '@/server/crash.ts';
import { loadSharedDb } from '@/server/db.ts';

export const dynamic = 'force-dynamic';

// Server-sent events: the round state five times a second. The browser animates between updates.
export async function GET(req: Request) {
  await loadSharedDb();
  startLoop(); // first request starts the round loop, never the build
  const enc = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  const stream = new ReadableStream({
    start(ctrl) {
      const send = () => { try { ctrl.enqueue(enc.encode(`data: ${JSON.stringify(snapshot())}\n\n`)); } catch { clearInterval(timer); } };
      send();
      timer = setInterval(send, 200);
      req.signal.addEventListener('abort', () => { clearInterval(timer); try { ctrl.close(); } catch {} });
    },
    cancel() { clearInterval(timer); },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive' } });
}

import { cookies } from 'next/headers';
import { loadSharedDb, saveSharedDb, share, UserError } from './db.ts';
import { userByToken, type User } from './account.ts';

export const SESSION = 'rival_session';

export async function currentUser() {
  return userByToken((await cookies()).get(SESSION)?.value);
}

/** Wraps a route: same-origin check on writes, user errors as 400, everything else as a logged 500. */
export function route(fn: (req: Request, user: User | null) => unknown, needsUser = true) {
  const once = async (req: Request) => {
    try {
      await loadSharedDb();
      const origin = req.headers.get('origin');
      if (req.method !== 'GET' && origin && new URL(origin).host !== req.headers.get('host'))
        return Response.json({ error: 'Cross-site request refused' }, { status: 403 });
      const user = await currentUser();
      if (needsUser && !user) return Response.json({ error: 'Create a free account to play' }, { status: 401 });
      return Response.json(await fn(req, user));
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
      console.error(e);
      return Response.json({ error: 'Something went wrong' }, { status: 500 });
    }
  };
  const run = async (req: Request) => {
    // Another instance saved while we worked: redo the request on its copy (the body can be read only once, so replay a clone).
    for (let attempt = 0; ; attempt++) {
      const res = await once(attempt < 3 ? req.clone() : req);
      if ((await saveSharedDb()) || attempt >= 3) return res;
    }
  };
  // With the shared database, one request at a time per instance: Vercel runs requests side by side in one instance, and a poll that
  // reloaded the file (and reset its dirty flag) in the middle of a login used to drop the new session, so the player looked signed in but got 401s.
  return (req: Request) => (share() ? exclusive(() => run(req)) : run(req));
}

let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
}

export const body = async (req: Request) => {
  try { const b = await req.json(); return b && typeof b === 'object' ? (b as Record<string, unknown>) : {}; }
  catch { throw new UserError('Invalid request'); }
};

// shortcut: in-memory, per server process; move to Redis or Postgres when running more than one instance.
const hits = new Map<number, number[]>();
export function rateLimit(userId: number, max = 15, windowMs = 1000) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter(t => now - t < windowMs);
  if (recent.length >= max) throw new UserError('Slow down a little');
  recent.push(now);
  hits.set(userId, recent);
}

import { avatarOf } from '@/server/account.ts';
import { loadSharedDb } from '@/server/db.ts';

/** A player's profile picture. URLs carry ?v=<version>, so the browser may cache each one for good. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await loadSharedDb();
  const a = avatarOf(Number((await params).id));
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(a.data), { headers: { 'Content-Type': a.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}

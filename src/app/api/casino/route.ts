import { games, configured } from '@/server/slotslaunch.ts';

export const dynamic = 'force-dynamic';

/** The demo-slot catalogue, or the reason it could not be loaded (shown on the Casino page). */
export async function GET() {
  if (!configured()) return Response.json({ games: [], error: 'SlotsLaunch keys are not set in .env.local.' });
  try { return Response.json({ games: await games() }); }
  catch (e) {
    const c = (e as { cause?: { code?: string } }).cause?.code;
    const reason = c === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' || c === 'SELF_SIGNED_CERT_IN_CHAIN'
      ? 'slotslaunch.com is blocked on this network (a web filter answers instead of SlotsLaunch).'
      : c === 'ENOTFOUND' || c === 'ECONNREFUSED' ? 'slotslaunch.com could not be reached.' : (e as Error).message;
    console.error('SlotsLaunch', c ?? '', (e as Error).message);
    return Response.json({ games: [], error: reason });
  }
}

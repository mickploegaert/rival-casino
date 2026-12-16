import { configured } from '@/server/slotslaunch.ts';

/** A fresh signed iframe URL for one game (valid one hour). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: 'Unknown game' }, { status: 400 });
  if (!configured()) return Response.json({ error: 'SlotsLaunch keys are not set' }, { status: 503 });
  return Response.json({ url: `/api/casino/frame/${id}` });
}

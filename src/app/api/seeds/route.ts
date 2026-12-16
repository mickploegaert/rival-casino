import { revealedSeeds, rotateSeeds } from '@/server/account.ts';
import { route, body } from '@/server/http.ts';

export const GET = route((_req, u) => ({ seeds: revealedSeeds(u!.id) }));
export const POST = route(async (req, u) => { rotateSeeds(u!.id, (await body(req)).clientSeed); return { ok: true }; });

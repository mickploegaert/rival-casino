import { assertAdmin, chatLog, setHidden, mute } from '@/server/admin.ts';
import { route, body } from '@/server/http.ts';
import { UserError } from '@/server/db.ts';

export const GET = route((req, u) => { assertAdmin(u); return { messages: chatLog(new URL(req.url).searchParams.get('q') ?? '') }; });

export const POST = route(async (req, u) => {
  assertAdmin(u);
  const b = await body(req);
  if (b.action === 'hide' || b.action === 'unhide') return setHidden(b.ids, b.action === 'hide');
  if (b.action === 'mute') return mute(b.name, b.minutes);
  throw new UserError('Unknown action');
});

import { messages, hiddenSince, post, report, online, tip, rain, ANNOUNCEMENT } from '@/server/chat.ts';
import { route, body, rateLimit } from '@/server/http.ts';
import { assertCanPlay } from '@/server/account.ts';

export const GET = route(req => {
  const q = new URL(req.url).searchParams;
  const ids = (q.get('known') ?? '').split(',').map(Number).filter(Number.isInteger).slice(0, 60);
  return { messages: messages(Number(q.get('after')) || 0), hidden: hiddenSince(ids), online: online(q.get('client')), announcement: ANNOUNCEMENT };
}, false);

export const POST = route(async (req, u) => {
  const b = await body(req);
  rateLimit(u!.id, 5, 10_000);
  if (b.action === 'report') return report(u!.id, b.id);
  assertCanPlay(u!.id); // players on a break stay out of chat, tips and rain too
  if (b.action === 'tip') return tip(u!.id, b.to, b.amount);
  if (b.action === 'rain') return rain(u!.id, b.amount);
  return post(u!.id, b.text, b.replyTo);
});

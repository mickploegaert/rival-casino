import { cookies } from 'next/headers';
import { createAccount } from '@/server/account.ts';
import { route, body, SESSION } from '@/server/http.ts';

export const POST = route(async req => {
  const token = createAccount((await body(req)).name);
  (await cookies()).set(SESSION, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365 });
  return { ok: true };
}, false);

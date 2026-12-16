import { cookies } from 'next/headers';
import { createAccount, login, logout, setPassword, takeBreak } from '@/server/account.ts';
import { route, body, SESSION } from '@/server/http.ts';
import { UserError } from '@/server/db.ts';

export const POST = route(async (req, user) => {
  const b = await body(req);
  const jar = await cookies();
  const keep = (token: string) => jar.set(SESSION, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 });
  switch (b.action) {
    case 'register': keep(createAccount(b.name, b.password)); return { ok: true };
    case 'login': keep(login(b.name, b.password)); return { ok: true };
    case 'logout': logout(jar.get(SESSION)?.value); jar.delete(SESSION); return { ok: true };
    case 'password': if (!user) break; setPassword(user.id, b.password); return { ok: true };
    case 'break': if (!user) break; return { pausedUntil: takeBreak(user.id, b.hours) };
  }
  throw new UserError(user ? 'Unknown action' : 'Sign in first');
}, false);

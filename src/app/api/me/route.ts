import { activeSeedHash } from '@/server/account.ts';
import { route } from '@/server/http.ts';
import { isAdmin } from '@/server/admin.ts';

export const GET = route((_req, u) => ({
  user: u && {
    name: u.name, balance: u.balance, clientSeed: u.client_seed, nonce: u.nonce, seedHash: activeSeedHash(u.id),
    hasPassword: !!u.password_hash, pausedUntil: u.paused_until > Date.now() ? u.paused_until : 0, wagered: u.wagered + u.xp, // level progress: wagered plus mission XP
    admin: isAdmin(u) || undefined,
    avatar: u.avatar_at ? `/api/avatar/${u.id}?v=${u.avatar_at}` : null,
  },
}), false);

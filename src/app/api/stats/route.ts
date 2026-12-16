import { playing, online } from '@/server/chat.ts';
import { route } from '@/server/http.ts';

export const GET = route(() => ({ playing: playing(), online: online(null) }), false);

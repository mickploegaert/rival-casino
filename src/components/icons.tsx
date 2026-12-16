// Icons: Lucide (one consistent 24px line set), brand logos from Simple Icons (CC0).
import {
  House, TrendingUp, Swords, Gem, Triangle, Dices, Rocket, Castle, Trophy, ShieldCheck, ReceiptText, HeartHandshake, Menu,
  Cherry, Sparkles, Spade, MessageSquare, X, SendHorizontal, Search, ChevronRight, ChevronDown, Bell, Settings, ChartColumn, Maximize,
  Star, Users, Keyboard, Volume2, VolumeX, Gift, Clock, Plus, Hand, Split, CopyPlus, Flag, ChartCandlestick, type LucideIcon,
} from 'lucide-react';

const L: Record<string, LucideIcon> = {
  lobby: House, home: House, crash: TrendingUp, duel: Swords, mines: Gem, plinko: Triangle, dice: Dices, limbo: Rocket,
  towers: Castle, race: Trophy, fair: ShieldCheck, bets: ReceiptText, care: HeartHandshake, menu: Menu, slots: Cherry,
  originals: Sparkles, blackjack: Spade, chat: MessageSquare, close: X, send: SendHorizontal, search: Search, chevron: ChevronRight, bell: Bell, 'chevron-down': ChevronDown,
  settings: Settings, stats: ChartColumn, expand: Maximize, star: Star, users: Users, keyboard: Keyboard, sound: Volume2,
  mute: VolumeX, gift: Gift, clock: Clock, hit: Plus, stand: Hand, split: Split, double: CopyPlus, surrender: Flag, bullrun: ChartCandlestick,
};
// Our own line icons where Lucide has nothing that fits, drawn on the same 24px grid and stroke.
const DRAWN: Record<string, React.ReactNode> = {
  // roulette wheel: rim, pockets ring, spokes, hub and the ball
  casino: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <path d="M12 5.5v3M12 15.5v3M5.5 12h3M15.5 12h3M7.4 7.4l2.1 2.1M14.5 14.5l2.1 2.1M16.6 7.4l-2.1 2.1M9.5 14.5l-2.1 2.1" /><circle cx="17.8" cy="5.6" r="1.3" fill="currentColor" stroke="none" /></>,
  // plinko: a triangle of pins and a ball dropping in
  plinko: <><circle cx="12" cy="3.6" r="2" fill="currentColor" stroke="none" />{[[12, 9], [9, 13], [15, 13], [6, 17], [12, 17], [18, 17], [3, 21], [9, 21], [15, 21], [21, 21]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="currentColor" stroke="none" />)}</>,
};
const BRAND: Record<string, string> = {
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  discord: 'M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.1.246.198.373.292a.077.077 0 0 1-.007.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.332-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.332-.946 2.418-2.157 2.418Z',
  youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  if (name === 'originals') return <img src="/brand/rival-swords.webp" width={size} height={Math.round(size * 0.73)} alt="" aria-hidden="true" className="icon-logo" />;
  if (DRAWN[name]) return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{DRAWN[name]}</svg>;
  if (BRAND[name]) return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor"><path d={BRAND[name]} /></svg>;
  const C = L[name] ?? House;
  return <C size={size} strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />;
}

/** Bitcoin mark (Simple Icons, CC0). Decoration only: balances are free play credits, not crypto. */
export const Btc = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="btc">
    <circle cx="12" cy="12" r="9" fill="#fff" />
    <path fill="#F7931A" d="M23.638 14.904c-1.602 6.43-8.113 10.34-14.542 8.736C2.67 22.05-1.244 15.525.362 9.105 1.962 2.67 8.475-1.243 14.9.358c6.43 1.605 10.342 8.115 8.738 14.548v-.002zm-6.35-4.613c.24-1.59-.974-2.45-2.64-3.03l.54-2.153-1.315-.33-.525 2.107c-.345-.087-.705-.167-1.064-.25l.526-2.127-1.32-.33-.54 2.165c-.285-.067-.565-.132-.84-.2l-1.815-.45-.35 1.407s.975.225.955.236c.535.136.63.486.615.766l-1.477 5.92c-.075.166-.24.406-.614.314.015.02-.96-.24-.96-.24l-.66 1.51 1.71.426.93.242-.54 2.19 1.32.327.54-2.17c.36.1.705.19 1.05.273l-.51 2.154 1.32.33.545-2.19c2.24.427 3.93.257 4.64-1.774.57-1.637-.03-2.58-1.217-3.196.854-.193 1.5-.76 1.68-1.93h.01zm-3.01 4.22c-.404 1.64-3.157.75-4.05.53l.72-2.9c.896.23 3.757.67 3.33 2.37zm.41-4.24c-.37 1.49-2.662.735-3.405.55l.654-2.64c.744.18 3.137.524 2.75 2.084v.006z" />
  </svg>
);

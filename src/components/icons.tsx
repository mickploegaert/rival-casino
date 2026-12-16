// Line icons for navigation, drawn on a 24px grid.
const P: Record<string, string> = {
  lobby: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  crash: 'M4 19l5-6 4 3 7-10M15 6h5v5',
  duel: 'M5 4l7 7M4 9l5-5M14 13l6 7M19 15l-4 4M19 4l-9 9M15 4h4v4M5 20l3-3',
  mines: 'M12 3l3 5 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z',
  plinko: 'M12 4a2 2 0 1 0 0 .01M7 10a1 1 0 1 0 0 .01M12 10a1 1 0 1 0 0 .01M17 10a1 1 0 1 0 0 .01M4 15a1 1 0 1 0 0 .01M9.5 15a1 1 0 1 0 0 .01M14.5 15a1 1 0 1 0 0 .01M20 15a1 1 0 1 0 0 .01M3 20h18',
  dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01',
  limbo: 'M3 20h18M6 20V10M12 20V4M18 20v-7',
  towers: 'M6 21V8l3-3 3 3 3-3 3 3v13zM10 21v-4h4v4M9 12h.01M15 12h.01',
  race: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  fair: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 5-5',
  bets: 'M4 6h16M4 12h16M4 18h10',
  care: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  slots: 'M4 5h16v14H4zM9 5v14M15 5v14',
  originals: 'M12 2l2.4 6.6L21 9l-5 4.6L17.5 21 12 17.3 6.5 21 8 13.6 3 9l6.6-.4z',
  blackjack: 'M7 4h9a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM17 7l2.6.7a1 1 0 0 1 .7 1.2l-2.7 10M11.5 9.5c-1.5 1.6-2.5 2.4-2.5 3.5a1.5 1.5 0 0 0 2.5 1.1V15.5h1v-1.4A1.5 1.5 0 0 0 15 13c0-1.1-1-1.9-2.5-3.5-.3-.3-.7-.3-1 0z',
  home: 'M4 10.5L12 4l8 6.5V20h-5v-5H9v5H4z',
  chat: 'M4 5h16v11H9l-5 4z',
  close: 'M6 6l12 12M18 6L6 18',
  send: 'M4 12l16-8-6 16-2-7z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  chevron: 'M9 6l6 6-6 6',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7.5M18 15c2.5.5 4 2.5 4 6',
  x: 'M4 4l16 16M20 4L4 20',
  discord: 'M6 6c4-2 8-2 12 0l2 10c-2 2-4 3-6 3l-1-2M6 6L4 16c2 2 4 3 6 3l1-2M9 12h.01M15 12h.01',
  youtube: 'M3 7c0-1 1-2 2-2h14c1 0 2 1 2 2v10c0 1-1 2-2 2H5c-1 0-2-1-2-2zM10 9l5 3-5 3z',
};
export function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name] ?? P.lobby} />
    </svg>
  );
}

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
};
export function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name] ?? P.lobby} />
    </svg>
  );
}

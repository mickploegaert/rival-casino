// Generates every RIVAL logo asset from one set of paths. Run: node brand/build.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const C = { black: '#0B0B10', surface: '#17151F', elevated: '#211D2C', purple: '#9565FF', deep: '#6540D9', lavender: '#C4AEFF', white: '#FFFFFF' };

// Grid: cap height 100, stems 24, bowl chamfers at 45°.
const R_BODY = 'M0 0H68L90 22V36L68 58H24V100H0Z M24 22H59L67 30L59 38H24Z'; // stem + bowl, chevron counter
const R_LEG = 'M32 66H62L89 100H59Z'; // the detached "rival" leg
const REST = [
  'M104 0H128V100H104Z', // I
  'M142 0H168L188 62.5L208 0H234L202 100H174Z', // V
  'M248 0H276L308 100H282L262 37.5L242 100H216Z', // A (parallel to V's right edge)
  'M322 0H346V76H392V100H322Z', // L
].join(' ');

const r = (ink, leg) => `<path fill="${ink}" fill-rule="evenodd" d="${R_BODY}"/><path fill="${leg}" d="${R_LEG}"/>`;
const word = (ink, leg) => `${r(ink, leg)}<path fill="${ink}" d="${REST}"/>`;
const svg = (vb, body, label = 'RIVAL') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>\n`;
// Places the 90×100 R centred in a square of side s at height h.
const placeR = (s, h, ink, leg) => { const k = h / 100; return `<g transform="translate(${(s - 90 * k) / 2} ${(s - h) / 2}) scale(${k})">${r(ink, leg)}</g>`; };

const files = {
  'rival-wordmark-dark.svg': svg('0 0 392 100', word(C.white, C.purple)),
  'rival-wordmark-light.svg': svg('0 0 392 100', word(C.black, C.deep)),
  'rival-wordmark-mono-white.svg': svg('0 0 392 100', word(C.white, C.white)),
  'rival-wordmark-mono-black.svg': svg('0 0 392 100', word(C.black, C.black)),
  'rival-mark.svg': svg('-5 0 100 100', r(C.white, C.purple), 'RIVAL mark'),
  'rival-mark-light.svg': svg('-5 0 100 100', r(C.black, C.deep), 'RIVAL mark'),
  'rival-mark-mono.svg': svg('-5 0 100 100', r(C.black, C.black), 'RIVAL mark'),
  'rival-horizontal.svg': svg('0 0 324 100',
    `<rect width="100" height="100" rx="22" fill="${C.deep}"/>${placeR(100, 54, C.white, C.lavender)}<g transform="translate(128 25) scale(.5)">${word(C.white, C.purple)}</g>`),
  'rival-app-icon.svg': svg('0 0 512 512',
    `<rect width="512" height="512" rx="114" fill="${C.surface}"/><rect x="3" y="3" width="506" height="506" rx="111" fill="none" stroke="#FFFFFF" stroke-opacity=".07" stroke-width="6"/>${placeR(512, 260, C.white, C.purple)}`, 'RIVAL app icon'),
  'favicon.svg': svg('0 0 64 64', `<rect width="64" height="64" rx="14" fill="${C.deep}"/>${placeR(64, 38, C.white, C.lavender)}`, 'RIVAL'),
  'rival-avatar.svg': svg('0 0 400 400', `<circle cx="200" cy="200" r="200" fill="${C.black}"/>${placeR(400, 168, C.white, C.purple)}`, 'RIVAL avatar'),
};

const dirs = [new URL('./assets/', import.meta.url), new URL('../public/brand/', import.meta.url)];
for (const dir of dirs) {
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(files)) writeFileSync(new URL(name, dir), body);
}
console.log(`wrote ${Object.keys(files).length} files to brand/assets/ and public/brand/`);

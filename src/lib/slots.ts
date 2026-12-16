import pragmatic from './pragmatic.json';
import nolimit from './nolimit.json';
import hacksaw from './hacksaw.json';

/**
 * One studio demo. s = the studio's game id (Pragmatic symbol or Nolimit tableId), vol = volatility 1–5, max = top win in × bet.
 * Data: pragmaticplay.fun/en/slots, nolimitcity.com/games, hacksawgaming.com/games/slots (refresh with the three scripts in scripts/).
 */
export type SlotGame = { s: string; n: string; rtp: number; vol: number; max: number; date: string; tags?: string[]; p?: 'nlc' | 'hs'; img?: string }; // rtp/max 0 and date '' = not published by the studio
export const STUDIOS = { pp: 'Pragmatic Play', nlc: 'Nolimit City', hs: 'Hacksaw Gaming' } as const;
export const SLOTS = [...(pragmatic as SlotGame[]), ...(nolimit as SlotGame[]), ...(hacksaw as SlotGame[])];
export const studioOf = (g: SlotGame) => STUDIOS[g.p ?? 'pp'];
export const slotBySymbol = (s: string) => SLOTS.find(g => g.s === s);
export const thumbOf = (g: SlotGame) => g.img ?? `https://cdn-cms.pragmaticplay.fun/slots-master/thumbs/${g.s}.webp`;
export const bgOf = (s: string) => `https://cdn-cms.pragmaticplay.fun/slots-master/bg/${s}.webp`;
export const logoOf = (s: string) => `https://cdn-cms.pragmaticplay.fun/slots-master/logos/${s}.webp`;
/**
 * The studio's own demo launcher, same query as on the studio's site. Only the server route builds it (see api/slots).
 * Hacksaw needs the game's current version (from its version.json), as their own launcher script does.
 */
export const demoUrl = (g: SlotGame, hacksawVersion = '') => g.p === 'hs'
  ? `https://static-live.hacksawgaming.com/${g.s}/${hacksawVersion}/index.html?language=en&channel=desktop&gameid=${g.s}&mode=2&token=demo&currency=EUR&partner=demo&env=https://rgs-demo.hacksawgaming.com/api&realmoneyenv=https://rgs-demo.hacksawgaming.com/api`
  : g.p === 'nlc'
  ? `https://demo.nolimitcdn.com/loader/game-loader.html?device=desktop&environment=demo&language=en&operator=FANPAGE_DEMO&currency=EUR&game=${encodeURIComponent(g.s)}`
  : `https://demogamesfree.pragmaticplay.net/hub-demo/openGame.do?lang=en&cur=USD&websiteUrl=${encodeURIComponent('https://clienthub.pragmaticplay.com/')}&gcpif=8012&gameSymbol=${encodeURIComponent(g.s)}&jurisdiction=99`;

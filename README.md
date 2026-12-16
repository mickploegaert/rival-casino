# RIVAL

A gaming platform prototype: seven provably fair RIVAL Originals, shared multiplayer Crash rounds and player-versus-player duels, played with free virtual credits.
**No real money:** there are no deposits, withdrawals or purchases, and credits have no cash value.

## Run it

Needs [Node.js 22.13 or newer](https://nodejs.org).

```sh
npm install
npm run dev        # http://localhost:3000, reloads as you edit
```

Or the production build: `npm run build` then `npm start`.

Click **Register**, pick a name and password and you get 10,000 credits. Data is kept in `data/rival.db` (delete it to start over).

## Put it online

`docker build -t rival .` then run it with a volume for the database, for example `docker run -p 3000:3000 -v rival-data:/data rival`, behind HTTPS (sign-in cookies are Secure in production). Any host that runs a container with a persistent disk works; serverless hosts do not (see docs/DECISIONS.md, decision 7).

## What's inside

| Path | What |
|---|---|
| `src/games/fair.ts` | Provably fair maths for every game (pure functions) |
| `src/server/` | Accounts, seeds, credit ledger, bet settlement, the shared Crash loop and duels (server only) |
| `src/app/api/` | HTTP endpoints the pages call |
| `src/app/`, `src/components/` | Pages and the seven game screens |
| `brand/` | Logo source (`build.mjs`), tokens, brand presentation |
| `docs/` | [Roadmap](docs/ROADMAP.md) and [architecture decisions](docs/DECISIONS.md) |

## Checks

```sh
npm test           # game maths (RTP simulations) and server settlement
npx tsc --noEmit   # types
```

CI runs both plus a production build on every push.

## Swapping things

- **Hero artwork:** replace `public/background.png`, then make the smaller files the home page loads: `background.webp`/`.avif` (full size) and `background-960.webp`/`.avif` (960 px wide). Any image tool works; the build used Pillow. While the image loads, a purple gradient shows instead.
- **Slot data source:** `src/server/slotslaunch.ts` loads the catalogue and signs iframe URLs. Put the keys in `.env.local` (`SLOTSLAUNCH_API_KEY`, `SLOTSLAUNCH_API_SECRET`, `SLOTSLAUNCH_DOMAIN`). To use another feed, return the same `{ id, name, provider, thumb }` objects from `games()` and a URL from `iframeUrl()`. Pinned titles are in `FEATURED_SLOTS` in `src/components/SlotLobby.tsx`.
- **Blackjack deck and table:** card faces and the back are in `src/components/games/blackjack/CardArt.tsx` (suit colours in `SUIT_COLORS`, the logo on the back is `/brand/rival-mark.svg`). Table colours and animation timing are the `.bj-*` rules in `src/app/globals.css`. Rules and side-bet pay tables are in `src/games/blackjack.ts`; change `RTP` there too (the tests check it).

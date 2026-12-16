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

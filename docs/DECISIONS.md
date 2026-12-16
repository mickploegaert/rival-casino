# Architecture decisions

Each entry: the decision, why, and what would change it. Newest last.

## 1. Stack: Next.js + TypeScript + Supabase (Postgres, Auth, Realtime)

- **Why:** one language front to back; Postgres gives transactions for the credit ledger; Supabase Auth and Realtime cover sign-in and live games such as Crash without running our own servers in the prototype.
- **Revisit if:** Crash or Rival Duel need more realtime capacity than Supabase Realtime gives; then move round broadcasting to a dedicated WebSocket service.

## 2. Outcomes are decided only on the server, provably fair

- Each player has a server seed (secret, its SHA-256 hash shown in advance), a client seed they can change, and a nonce that goes up by one per bet.
- Floats come from HMAC-SHA256(server seed, `clientSeed:nonce:round`), 4 bytes per float, 8 floats per hash. Every game turns those floats into a result with a published formula (`src/games/fair.ts`).
- When a player rotates their seed, the old server seed is revealed so they can verify every past bet.
- **Why:** players can check that results were fixed before they bet, and the client never computes anything that decides a payout.

## 3. Credits are integers in a double-entry ledger

- Balances are `bigint` minor units (1 credit = 100 units); no floats touch money-like values.
- A bet is one Postgres function: lock the wallet row, check the balance, insert the bet and both ledger entries, update the balance, in one transaction.
- **Why:** no rounding drift, no double spending under concurrent requests, and a complete audit trail.

## 4. House edge is one constant, 1%

- Every Original targets a 99% return to player; tests assert each game's expected value.
- **Revisit if:** a regulator or game design needs per-game edges.

## 5. Third-party games only through official agreements

- Pragmatic Play and Nolimit City sell only to businesses, either by direct agreement or through an aggregator (for example SOFTSWISS, iSoftBet, Vyking). Sandbox credentials and API specifications are given after an agreement, normally only to licensed operators.
- No scraped, unofficial or iframe-embedded provider games, demo or otherwise.
- No adapter is written before an agreement: without the real API spec it would be guesswork. When one is signed, the adapter covers the launch URL and seamless-wallet callbacks (debit, credit, rollback) against the existing ledger.

## 6. Real money is off by construction

- There is no deposit, withdrawal or purchase code in the prototype, and no payment provider SDK. Adding one requires passing the real-money gate in [ROADMAP.md](ROADMAP.md).

## 7. Prototype storage is SQLite (Node's built-in `node:sqlite`)

- Zero setup: `npm install && npm run dev` works with no database server or keys. Writes run in `BEGIN IMMEDIATE` transactions, balances have a `CHECK (balance >= 0)`, and the ledger is append-only.
- **Limit:** one server process with a local disk. Serverless hosts (Vercel, Netlify) lose the file.
- **Change when deploying:** move `src/server/db.ts` to Postgres (Supabase, decision 1). The schema is plain SQL and the bet logic already runs inside one transaction, so the port is the query layer, not the design.

## 8. Accounts: name and password, sessions in an httpOnly cookie

- Passwords are hashed with scrypt and a per-user salt and compared in constant time. Five wrong passwords lock a name for a minute. Sessions last 30 days; signing out deletes the session row.
- Accounts made before passwords existed keep working and are asked to add one.
- No emails are stored. Password reset therefore does not exist yet; add email (or Supabase Auth) before a public beta.

## 9. Crash is one shared round for everybody

- The server runs the round loop (7 s betting, flight, 3 s pause) in its own process, started by the first Crash request, never by the build.
- Each round's seed is generated before betting opens; its SHA-256 hash is shown to everybody while bets are open and the seed is revealed at the crash. Point = crash formula of HMAC(seed, `rival-crash:roundNumber:0`).
- Cash-outs and auto cash-outs are timed by the server clock. Browsers get the state five times a second over server-sent events and animate in between.
- A restart mid-round refunds every unsettled stake and voids the round.
- **Limit:** one server process. Several instances need the loop in one worker and a shared pub/sub.

## 10. Player-versus-player duels

- Posting a challenge takes the stake and commits a fresh server seed (hash public). The accepter's own client seed and the duel number complete the inputs, so neither player nor the house alone picks the rolls. The winner gets 1.98× the stake; a tie refunds both.
- A player may have three open challenges and can withdraw any of them for a full refund.

## 11. Layout follows the familiar crypto-casino pattern, in RIVAL's own style

- Left sidebar (collapsible; a drawer plus a bottom bar on phones), top bar with the wallet in the middle, lobby rows that scroll sideways, a live bets board with tabs.
- The illustrated background (`public/background.png`, served as `background.webp`) sits behind the top of every page and fades into the page colour: fully on the lobby, dimmed on other pages.
- No layout, images or code were copied from any other site; they could not even be loaded from this network.

## 12. Slots are RIVAL's own, not studio games

- Studio slots (Pragmatic Play, Nolimit City and others) are their property and are only licensed to licensed operators; embedding them without an agreement is not allowed. RIVAL therefore has its own three slots, drawn in SVG, with no studio's names or art.
- Outcomes come from the same seeds as the Originals: `floatStream` gives as many numbers as a spin needs, so every spin can be replayed on the fairness page.
- Pay tables are scaled to a 96.5% return, measured over 2 million spins (`node --experimental-strip-types src/games/slots.tune.mjs`); the test suite checks each slot stays between 90% and 102% over 150,000 seeded spins. Wins are capped (5,000×, 2,500×, 1,000×).

## 13. Live chat with moderation

- Signed-in players only; a player on a break cannot post. Messages are stored in SQLite (`chat`, `chat_reports`), polled every 2.5 seconds; no websockets needed at this size.
- Moderation, all enforced on the server: a word filter that masks blocked words and strips links, 200 characters, slow mode (one message per 3 seconds), a rate limit of 5 requests per 10 seconds, and reports: three different players reporting a message hides it for everyone.
- The online count is browsers that polled chat in the last 30 seconds. "N playing" is players who bet in that game in the last 10 minutes. No padded numbers.

## 14. Layout and game page template

- Top bar across the page (logo, section links, wallet, chat toggle, Login/Register), a rounded nav pill on the left, chat on the right (a drawer below 1100px). Desktop first; the phone layout is basic.
- Every game uses one template: the game card with a bottom bar (settings, session stats, fullscreen, Fairness modal), then an info block with the real RTP and house edge, "Games for you" and a bet table (My bets, All bets, High rollers, Race leaderboard).
- Compliance placeholders live in `src/lib/compliance.ts` (licence text, blocked countries) and `src/proxy.ts` (the geo-blocking hook). The licence text says plainly that RIVAL has no licence.

## 15. Blackjack, own slots removed, Casino tab waits for SlotsLaunch

- Blackjack is a RIVAL Original: infinite deck from the player's seeds (52 independent draws per round, stored with the round), dealer stands on all 17s and peeks, 3:2, double on any two, one split, split aces one card, no insurance. House edge with basic strategy measured at 0.59% over 3 million rounds, so the page says 99.4% RTP.
- The three RIVAL slots (decision 12) were removed at the owner's request. Old bets on them stay in the history.
- The Casino tab is for studio demo slots through SlotsLaunch. The credentials sit in `.env.local` (never committed). It is not wired up yet: the SlotsLaunch site and API are blocked by the network filter on the development machine, so its documentation could not be read; no integration is written from guesses (same rule as decision 5).

## 16. Demo slots through SlotsLaunch, signed on the server
SlotsLaunch is the licensed source for studio demo games (Pragmatic Play and others). `src/server/slotslaunch.ts` ports the official `slotslaunch-php` client: API calls carry `X-SL-Timestamp` and an HMAC-SHA256 signature of `timestamp\nMETHOD\n/path`, iframe URLs carry `token`, `exp` and an HMAC of `gameId\nexp\ndomain`. The secret stays in `.env.local` on the server. The game catalogue is cached for an hour. Favourite titles (Double Mummy's Jewels 1000 first, then well-known Pragmatic games) are pinned by name. We do not embed games straight from a studio's website.

## 17. Blackjack: 6-deck shoe per round, side bets, insurance, surrender
Each round gets a fresh 6-deck shoe, Fisher-Yates shuffled from the seed stream, so every hand stays provable on its own (a shoe shared across rounds could not be verified per bet; no cut card). Rules: S17, peek, 3:2, insurance 2:1 on an ace, double after split, split to 4 hands, split aces one card, late surrender. Returns: main 99.7% with basic strategy (4M simulated rounds, ±0.06%), insurance 92.6%, Pair Up 93.9% and Trio 95.4% (exact, by counting every draw). Cards are original vector art drawn in code (`CardArt.tsx`), animated with CSS rather than PixiJS/GSAP. Bets placed before this change cannot be re-verified with the new shoe.

## 18. Players: unlimited refills, levels, tips, rain
Refill always adds 10,000 play credits (rate limited). Levels come from total wagered (`xpFor(level) = 1000·(level−1)²` credits), with six tiers that colour the avatar border. Tips and rain move play money through the ledger; rain splits equally over up to 25 people who chatted in the last 15 minutes. Big wins (10× and at least 50 credits) post a ticker line in chat.

## 17. Pragmatic Play demos straight from the studio, SlotsLaunch removed
The owner has permission to use the Pragmatic Play demo games from pragmaticplay.fun. SlotsLaunch never worked on the development network, so it is removed (routes, proxy, signing; see git history before this change). The full released catalogue sits in `src/lib/pragmatic.json` and each game page frames `/api/slots/<symbol>`, which accepts only symbols from the catalogue and redirects to `demogamesfree.pragmaticplay.net/hub-demo/openGame.do` with the same query the studio's own site uses. The iframe is sandboxed (no top navigation) and sends no referrer. This replaces the "no iframe-embedded provider games" rule in decision 5 and the last sentence of decision 16 for Pragmatic Play only. The demos use the studio's play money; RIVAL credits are never involved.


## 18. Nolimit City demos, same setup as Pragmatic Play
The owner arranged permission with Nolimit City as well. `scripts/nolimit-catalogue.mjs` reads the public game pages listed in nolimitcity.com's sitemap and writes `src/lib/nolimit.json` (released slots with a demo only). `/api/slots/<tableId>` redirects to `demo.nolimitcdn.com/loader/game-loader.html` with the query their own `nolimit.js` builds for the `demo` environment and operator `FANPAGE_DEMO` (what their fan site uses; `nolimitcity` answers "game not enabled"). Their private CMS API is not used.

## 19. Hacksaw Gaming demos
Permission arranged by the owner, same setup as decisions 17 and 18. `scripts/hacksaw-catalogue.mjs` reads hacksawgaming.com/games/slots (name, id, thumbnail, volatility) and each game page for the max win; Hacksaw publishes no RTP or release date, so those stay empty rather than guessed. `/api/slots/<id>` reads the game's `version.json` and redirects to `static-live.hacksawgaming.com/<id>/<version>/index.html` with the demo query their launcher script builds (`partner=demo`, `mode=2`, the `rgs-demo` API).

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

## 8. Accounts are name-only guest accounts

- A player picks a name and gets a random session cookie (httpOnly, SameSite=Lax, Secure in production). No passwords or emails are stored.
- **Why:** virtual credits only, so there is nothing of value to protect yet, and no personal data to safeguard.
- **Limit:** losing the cookie loses the account. Add real sign-in (Supabase Auth) before a public beta.

## 9. Crash is single-player for now

- Each player gets their own round with a crash point from their own seeds; the server decides cash-outs by its own clock, so a slow or tampered client cannot cash out late.
- **Revisit:** shared rounds need one round seed chain for everybody and a realtime broadcast (decision 1).

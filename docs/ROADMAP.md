# RIVAL roadmap

RIVAL is built as a **virtual-credit prototype**. Credits have no cash value: they cannot be bought, sold, deposited or withdrawn. Real-money play stays switched off until the gate at the bottom of this file is passed. Architectural decisions are recorded in [DECISIONS.md](DECISIONS.md).

| Phase | Goal | Done when | Status |
|---|---|---|---|
| 0. Brand | Logo system, palette, type, tokens | `brand/` assets and `brand/tokens.css` exist | Done |
| 1. Fairness core | Provably fair outcome engine for every Original | `src/games/fair.ts` passes its tests (`npm test`) | Done |
| 2. Website shell | Next.js app: layout, lobby, game pages, accounts, credit balance | Sign up, see 10,000 free credits, browse the lobby on desktop and phone | Done |
| 3. Backend | Ledger, bet API, seed rotation, rate limits | A bet is settled atomically on the server; the client can only send inputs | Done (SQLite; Postgres at deployment, see decision 7) |
| 4. Originals v1 | Dice, Limbo, Mines, Plinko, Towers, Crash | Each game playable end to end with animation, sound and a verify screen | Done (Crash is single-player for now) |
| 5. New Originals | Games only RIVAL has (concepts below) | One concept prototyped and played by testers | Rival Duel (vs house) and the Ladder race board built; Split and PvP duels open |
| 6. Provider sandbox | Third-party slots through an adapter | Only after a signed provider or aggregator agreement grants sandbox access | Blocked: needs a commercial agreement |
| 7. Hardening and launch | Security review, load tests, monitoring, deployment | Public virtual-credit beta | Partly: tests, CI, security headers, rate limit, origin checks. Open: hosting choice, Postgres move, monitoring, load tests |

Security, tests and CI are part of every phase, not only phase 7.

## Original game concepts beyond the classics

- **Rival Duel.** Two players stake credits into one round; both outcomes come from the same committed seed pair, and the higher result takes the pot. Head-to-head play is the brand's idea made literal.
- **Split.** Every round the player chooses a side of a split line; the line's position is revealed provably fair. Simple, fast, and it uses the split-R motif as its visual.
- **Ladder Race.** A weekly board where every Original contributes points by multiplier reached, not credits wagered, so skillful risk-taking ranks higher than volume.

## Real-money gate

All of these must be true before any real-money feature is built, not just switched on:

1. A gambling licence for each target market, and geo-blocking everywhere else.
2. KYC, age verification and AML procedures approved under that licence.
3. Responsible-gambling tools: deposit and loss limits, time-outs, self-exclusion.
4. Independent certification of the RNG and game maths by an accredited test lab.
5. Signed agreements with every third-party game provider or aggregator used.
6. Legal review of the payment flows.

Note: selling virtual credits for money, or letting them convert to prizes, can itself be regulated gambling in many places. Keep credits free and worthless until legal advice says otherwise.

## Open work, in order

1. Choose hosting and move storage to Postgres (decision 7), then deploy a private beta.
2. Shared multiplayer Crash rounds and player-versus-player Rival Duel (needs realtime, decision 1).
3. Real sign-in (email or passkey) so accounts work across devices (decision 8).
4. More Plinko row counts and risk levels, Towers difficulties, auto-bet.
5. Provider adapter, once an agreement gives a real API spec (decision 5).

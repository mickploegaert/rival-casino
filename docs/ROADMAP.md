# RIVAL roadmap

RIVAL is built as a **virtual-credit prototype**. Credits have no cash value: they cannot be bought, sold, deposited or withdrawn. Real-money play stays switched off until the gate at the bottom of this file is passed. Architectural decisions are recorded in [DECISIONS.md](DECISIONS.md).

| Phase | Goal | Done when | Status |
|---|---|---|---|
| 0. Brand | Logo system, palette, type, tokens | `brand/` assets and `brand/tokens.css` exist | Done; crossed-blades emblem (`public/rival.png`) used as hero art |
| 1. Fairness core | Provably fair outcome engine for every Original | `src/games/fair.ts` passes its tests (`npm test`) | Done |
| 2. Website shell | Sidebar layout, lobby, game pages, accounts, wallet | Register, sign in, browse on desktop and phone | Done |
| 3. Backend | Ledger, bet API, seed rotation, rate limits | Bets settled atomically on the server | Done (SQLite, decision 7) |
| 4. Originals v1 | Dice, Limbo, Mines, Plinko, Towers, Crash | Playable with animation, sound, verify screen | Done: shared multiplayer Crash, Plinko 8/12/16 rows × 3 risks, Towers 3 difficulties, auto-bet |
| 5. New Originals | Games only RIVAL has | One concept played by testers | Done: player-versus-player Rival Duel and the Ladder race |
| 6. Provider sandbox | Third-party slots through an adapter | A signed provider or aggregator agreement | Blocked: needs a commercial agreement and a licence |
| 7. Hardening and launch | Security, deployment, monitoring | Public virtual-credit beta | Partly: passwords, sessions, breaks, rate limits, CI, Dockerfile. Open: hosting, HTTPS, monitoring, load test |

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

1. Pick a host and put the Docker image online behind HTTPS with a persistent volume (decision 7). Add uptime and error monitoring.
2. Load-test the shared Crash loop and the duel lobby; move rate limits and login throttling to the database before running more than one server.
3. Split, the third concept, if testers ask for more Originals.
4. Phase 6 only after a licence and a signed agreement.

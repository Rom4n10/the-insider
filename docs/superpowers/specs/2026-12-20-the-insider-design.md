# THE INSIDER: design (approved 2026-12-20)

**Pitch:** Among Us meets insider trading. Four traders, three corporations, one collapse. One of you already knows which.

**Why:** win Solana Blitz V11 ("Play the Market"). Judged on creativity, technical depth, and how compellingly it shows what is possible on Solana. Submissions close 2026-12-22 07:00 AR.

## Goals
- A full game in about 3 minutes, understood in 15 seconds, playable by one judge with no wallet (bots fill the table).
- Secrets are enforced by a MagicBlock Private Ephemeral Rollup, not by a server or a commit hash.
- Stakes enter and leave through Solana (devnet test SOL).

## Non-goals
Role abilities, NFTs, chat, mainnet, real prices, real money.

## Approaches considered
- **A. Original GDD** (two factions, four abilities, commit/reveal): too many rules for a 60 s demo; several rivals already use commit/reveal.
- **B. Insider trading + deduction on a Private ER: chosen.**
- **C. Solo vs bots on a public ER:** safest, least original, and secrets would not be secret.

## Rules
- 4 seats, 1000 credits each, 3 corporations at price 100, 3 rounds, then a vote.
- One seat is the Insider and knows the doomed corporation. Each other seat privately knows one corporation that is clean.
- Each round, secretly pick one: BUY 1-3, SHORT 1-3, INVESTIGATE a seat (see what that seat did this round), or PASS. Optionally attach a public claim ("X is clean" / "X is rotten"), which may be a lie.
- All orders fill together at one clearing price: `old + 4 * net shares + noise(-8..8)`, clamped to 20..250. No front-running. Only prices and claims are public.
- Vote. The Insider is caught when 2 or more of the other three accuse them.
- The doomed corporation goes to 0. Net worth = credits + shares * price, floored at 0. A caught Insider forfeits everything to the correct accusers.
- The pot is split in proportion to net worth.

## Accounts
| PDA | Visibility | Content |
|---|---|---|
| `Room` | public | players, phase, prices, claims, final dossier |
| `Secret` | private, no members | VRF output, seed, insider, doomed corporation |
| `Seat` x4 | private, only its session key | entropy, role, tip, credits, shares, orders, intel, vote |
| `Vault` | base layer, never delegated | the pot |

## Randomness
The VRF oracle sits outside the enclave, so VRF output alone must not reveal the Insider. Each seat first submits 32 private bytes inside the enclave. After all four are locked, VRF is requested. `seed = sha256(tag, vrf, e0..e3)`. The seed is published at the end so anyone can recompute the deal.

## No stuck funds
The lobby can be cancelled on base; a delegated table that stalls can be aborted by anyone after a timeout; rounds and votes resolve without absent players; settlement is permissionless.

## Honest limits
Privacy holds as far as the TEE is trusted. On a solo table, the browser holds the bots' keys. Not audited. Devnet only.

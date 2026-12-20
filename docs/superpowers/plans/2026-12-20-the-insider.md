# THE INSIDER Implementation Plan

**Goal:** a devnet-live, solo-playable hidden-information market game.
**Architecture:** one Anchor program; lobby and settlement on Solana, play inside the MagicBlock TEE rollup; Next.js client with browser-side bots.
**Tech Stack:** anchor-lang 1.0.2, ephemeral-rollups-sdk 0.18 (anchor, vrf, access-control), SBPF v3, Next.js, TypeScript.
**Spec:** `docs/superpowers/specs/2026-12-20-the-insider-design.md`

## Review Focus
1. A player closes the tab mid-round: the round still resolves after its deadline.
2. VRF never answers: the table can be aborted and refunded.
3. A stranger asks the rollup for another seat or the secret: denied.
4. A buy exceeds available credits: fills partially, never goes negative.
5. Page reload mid-game: the seat is recovered from stored session keys.

## Tasks
- [x] 1. `rules.rs`: pure rules (`derive_deal`, `noise`, `clear_round`, `finalize`, `payouts`) with unit tests.
- [x] 2. `state.rs`, `lib.rs`: accounts and instructions; build SBPF v3 and IDL.
- [ ] 3. `web/scripts/smoke.ts`: full four-seat game, including privacy denial checks (review focus 3). Passes on the local stack; devnet pending funds.
- [x] 4. `web/`: engine mirror, bots, balance simulation, screens, guest wallet, chain client.
- [x] 5. Multiplayer by table link; reload recovery (review focus 5).
- [ ] 6. Full browser playthrough, README, pitch, video script.

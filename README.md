# The Insider

**Among Us meets insider trading, on a Solana private rollup.**

Four traders, three companies, one collapse. One of you already knows which.

**[Play it now](https://the-insider-orpin.vercel.app)**, no wallet needed. Live on Solana devnet, program [`GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex`](https://explorer.solana.com/address/GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex?cluster=devnet).

Built for MagicBlock Solana Blitz V11, "Play the Market: Entertainment Finance".

![The verdict: every sealed order opens](docs/images/verdict.png)

## The game

A game takes about three minutes.

1. **Get your tip.** The Insider learns which company will collapse. Each other player learns one company that is clean.
2. **Trade in secret, talk in public.** For three rounds, secretly buy, short, investigate a player, or pass. Only the resulting price is public. You may attach a public claim, true or not.
3. **Accuse.** The doomed stock goes to zero. If two of the other three name the Insider, the Insider loses everything to them.

The pot is split by net worth. The market is the evidence: selling moves the price, and the noise is bounded, so the board can tell you "net selling, 2 shares or more". Somebody sold. Who?

## Why this needs an Ephemeral Rollup

A social deduction game is only as good as its secrets. On a public chain everybody can read your role and your order. Commit and reveal hides a move, but it cannot hide a role that the program itself must act on, and a player who refuses to reveal stalls the table.

The Insider plays inside a **MagicBlock Private Ephemeral Rollup**. The program can read every hand, so it can clear a market and judge a vote. Players can read only their own.

| Piece | How it is used |
|---|---|
| **Private Ephemeral Rollup** | Each hand is an account with exactly one permitted reader. The secret (who, which) has none. Other people's transactions come back blank |
| **Delegation** | Six accounts move from Solana to the rollup when the table fills, and return with the result |
| **VRF** | Deals the roles. Its output is mixed with 32 private bytes from each player, so the oracle cannot know the Insider either |
| **Session keys** | One approval to sit down, then no popups and no fees |
| **Solana** | Holds the pot in a vault that is never delegated, and pays out from the committed result |

## Check it yourself

- **During a game**, press *Read their hand* next to any player. Your browser really asks the rollup for that account, with your key, and gets nothing.
- **After a game**, every hand is published on Solana. Your browser recomputes `sha256(tag, vrf, entropy of all four players)` and confirms that it produces the same Insider and the same doomed company.
- `web/scripts/smoke.ts` plays a full game and asserts that hands, the secret and order transactions are unreadable to others, that nobody acts twice, and that a table cannot be paid twice.
- `web/scripts/abort.ts` checks that a stalled table can be called off by a guest and refunded in full.

## How it works

```mermaid
sequenceDiagram
    participant P as Players
    participant S as Solana
    participant R as Private rollup
    participant V as VRF oracle
    P->>S: create_room, join_room x4 (stakes go to the vault)
    P->>S: delegate_seat x4, delegate_table
    P->>R: seal every hand, lock_entropy x4
    P->>R: request_deal
    R->>V: request
    V->>R: randomness
    P->>R: deal
    loop 3 rounds
        P->>R: submit_order x4 (private)
        P->>R: resolve_round (one clearing price)
    end
    P->>R: submit_vote x4 (private), finalize
    R->>S: open_hands, close_table (commit and undelegate)
    P->>S: settle (the program pays the pot)
```

All orders in a round fill together at one price: `old + 4 × net shares + noise(−8…8)`. Acting first or last gives no advantage, and nobody can be front-run.

**No step depends on one person.** Deadlines resolve rounds without absent players, anyone seated can push the game on, stalled setups can be aborted, and anyone can settle. On devnet, we closed the host's browser in round two: the other player finished the game and was paid.

## Run it

You need Docker and Node 24.

```bash
docker build -t insider-dev -f tools/Dockerfile tools
docker build -t insider-stack -f tools/stack.Dockerfile tools
```

Create `keys/program.json`, `keys/deployer.json` and `keys/sponsor.json` with `solana-keygen`. `keys/` is ignored by git. A new program key means updating the program ID in `lib.rs` and `Anchor.toml`.

```bash
bash scripts/build.sh                 # tests, both program builds, IDL
bash tools/stack-up.sh                # local Solana + private rollup
cd web && npm install
npx tsx scripts/smoke.ts local ../keys/deployer.json
NEXT_PUBLIC_CLUSTER=local npm run dev # http://localhost:3210
```

Guest play needs `SPONSOR_KEY` (a devnet keypair as a JSON array) in `web/.env.local`. Without `NEXT_PUBLIC_CLUSTER` the app uses devnet. `bash scripts/devnet.sh` deploys there.

| Path | |
|---|---|
| `programs/the_insider/src/rules.rs` | The game rules, pure and unit tested |
| `programs/the_insider/src/lib.rs` | Instructions |
| `web/lib/chain-table.ts` | Drives a table from chain state, which is why a reload just resumes |
| `web/lib/bots.ts` | Bots. They see one seat and the public board, like a player |
| `docs/original/` | The first design, before it became this one |

## Honest limits

- Privacy is as strong as the rollup's secure hardware (TEE) and its operator. It is not zero knowledge.
- The host's browser runs the bots, so a host who opens the developer tools can read bot hands. Human hands stay private.
- The local stack mocks one thing, the VRF answer. Never deploy the `mock-vrf` build.
- Devnet and test SOL only. Not audited. Games for money are regulated in many places; this is a prototype.

## Author

Built by Román Molina. [LinkedIn](https://www.linkedin.com/in/romanmolina/)

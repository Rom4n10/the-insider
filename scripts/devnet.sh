#!/usr/bin/env bash
# Deploys the program to devnet, funds the guest faucet and plays one full game there.
# Needs about 5 devnet SOL in keys/deployer.json.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/dev.sh 'set -e
solana balance -u https://rpc.magicblock.app/devnet -k keys/deployer.json
# A fixed buffer lets an upload that the public RPC cut short pick up where it stopped.
[ -f keys/buffer.json ] || solana-keygen new -s --no-bip39-passphrase -o keys/buffer.json >/dev/null
for attempt in 1 2 3 4 5 6; do
  if solana program deploy dist/the_insider.so -u https://rpc.magicblock.app/devnet -k keys/deployer.json --program-id keys/program.json --buffer keys/buffer.json --with-compute-unit-price 1000 --max-sign-attempts 60; then deployed=1; break; fi
done
[ "${deployed:-}" ]
solana transfer $(solana-keygen pubkey keys/sponsor.json) 1 -u https://rpc.magicblock.app/devnet -k keys/deployer.json --allow-unfunded-recipient'
cd web && npx tsx scripts/smoke.ts devnet ../keys/deployer.json

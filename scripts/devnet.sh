#!/usr/bin/env bash
# Deploys the program to devnet, funds the guest faucet and plays one full game there.
# Needs about 5 devnet SOL in keys/deployer.json.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/dev.sh 'set -e
solana balance -u devnet -k keys/deployer.json
solana program deploy dist/the_insider.so -u devnet -k keys/deployer.json --program-id keys/program.json --with-compute-unit-price 1000 --max-sign-attempts 100 --use-rpc
solana transfer $(solana-keygen pubkey keys/sponsor.json) 1 -u devnet -k keys/deployer.json --allow-unfunded-recipient'
cd web && npx tsx scripts/smoke.ts devnet ../keys/deployer.json

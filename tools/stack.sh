#!/usr/bin/env bash
# Starts the local stack with the program preloaded. Runs inside the insider-stack image.
# Same runtime features as devnet, so what runs here runs there.
mb-test-validator --clone-feature-set --url devnet --reset --ledger /tmp/ledger --upgradeable-program /w/keys/program.json /w/dist/the_insider.local.so "$(solana-keygen pubkey /w/keys/deployer.json)" >/tmp/base.log 2>&1 &
until solana cluster-version -u http://127.0.0.1:8899 >/dev/null 2>&1; do sleep 1; done
# Preloaded programs are only callable after a few slots, and the rollup exits if they are not.
until [ "$(solana slot -u http://127.0.0.1:8899)" -gt 40 ]; do sleep 1; done
RUST_LOG=info ephemeral-validator --no-tui --lifecycle ephemeral --remotes http://127.0.0.1:8899 --remotes ws://127.0.0.1:8900 --listen 127.0.0.1:7799 --reset >/tmp/er.log 2>&1 &
until (exec 3<>/dev/tcp/127.0.0.1/7799) 2>/dev/null; do sleep 1; done
sleep 3
query-filtering-service --listen-addr 0.0.0.0:6699 --listen-addr-ws 0.0.0.0:6700 --ephemeral-url http://127.0.0.1:7799 --ephemeral-url-ws ws://127.0.0.1:7800 --token-expiry-days 180 --add-cors-headers >/tmp/qfs.log 2>&1 &
sleep 2
solana airdrop 100 "$(solana-keygen pubkey /w/keys/deployer.json)" -u http://127.0.0.1:8899
solana airdrop 100 "$(solana-keygen pubkey /w/keys/sponsor.json)" -u http://127.0.0.1:8899
echo READY
wait

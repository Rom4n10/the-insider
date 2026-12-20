#!/usr/bin/env bash
# Tests the rules, then builds the program for devnet and for the local stack, plus the IDL.
set -euo pipefail
cd "$(dirname "$0")/.."
sbf="cargo build-sbf --arch v3 --tools-version v1.54"
bash scripts/dev.sh "set -e; mkdir -p dist web/lib/idl
cargo test -q --lib
$sbf -- --features mock-vrf && cp target/deploy/the_insider.so dist/the_insider.local.so
$sbf && cp target/deploy/the_insider.so dist/the_insider.so
anchor idl build -o web/lib/idl/the_insider.json -t web/lib/idl/the_insider.ts"

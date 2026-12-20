#!/usr/bin/env bash
# Runs a command in the Solana/Anchor toolchain container, from the repo root.
set -euo pipefail
export MSYS_NO_PATHCONV=1
root="$(cd "$(dirname "$0")/.." && (pwd -W 2>/dev/null || pwd))"
exec docker run --rm -v "$root:/w" -v insider-cargo:/usr/local/cargo/registry -v insider-target:/w/target -w /w insider-dev bash -c "$*"

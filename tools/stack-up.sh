#!/usr/bin/env bash
# (Re)starts the local MagicBlock stack and waits until it is ready.
export MSYS_NO_PATHCONV=1
root="$(cd "$(dirname "$0")/.." && (pwd -W 2>/dev/null || pwd))"
docker rm -f insider-stack >/dev/null 2>&1
docker run -d --name insider-stack -p 8899:8899 -p 8900:8900 -p 6699:6699 -p 6700:6700 -v "$root:/w" insider-stack bash /w/tools/stack.sh >/dev/null
for _ in $(seq 1 60); do docker logs insider-stack 2>&1 | grep -q READY && exit 0; sleep 2; done
exit 1

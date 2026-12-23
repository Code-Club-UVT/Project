#!/usr/bin/env bash
# Recreates one service, or all containers of a target. Use it after editing config/*.json or .env.
#   scripts/restart.sh live            recreate everything
#   scripts/restart.sh live gateway    recreate only the gateway
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
ensure_networks
if [ -n "${2:-}" ]; then
    dc up -d --force-recreate --no-deps "$2"
else
    dc up -d --force-recreate --remove-orphans --wait --wait-timeout 240
fi
dc ps

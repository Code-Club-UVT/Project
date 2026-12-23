#!/usr/bin/env bash
# Starts (or updates to the current .env) everything of a target and waits until it is healthy.
#   scripts/up.sh dev|test|live|proxy
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
ensure_networks
dc up -d --remove-orphans --wait --wait-timeout 240
dc ps

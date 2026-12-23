#!/usr/bin/env bash
# Stops and removes the containers of a target. Data (./data), secrets and backups are not touched.
#   scripts/down.sh dev|test|live|proxy
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
dc down --remove-orphans

#!/usr/bin/env bash
# Follows the logs of a target, or of one service.
#   scripts/logs.sh live
#   scripts/logs.sh live core-api
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
shift
dc logs -f --tail=100 "$@"

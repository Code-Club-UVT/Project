#!/usr/bin/env bash
# Installed as <root>/scripts/ctl.sh: hands every call to the ctl.sh of the named environment's release, so the
# server console and the cc wrappers keep one path. The verbs are documented in that file.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

target=""
for arg in "${@:2}"; do
    case "$arg" in dev | test | live | proxy) target="$arg"; break ;; esac
done

if [ "${1:-}" = status ] && [ -z "$target" ]; then
    if docker info >/dev/null 2>&1; then d=(docker); else d=(sudo docker); fi
    exec "${d[@]}" ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
fi

# The proxy belongs to no environment: any installed release can operate it.
candidates=("$target")
[ -n "$target" ] && [ "$target" != proxy ] || candidates=(live test dev)
for env in "${candidates[@]}"; do
    script="$ROOT/$env/release/scripts/ctl.sh"
    [ -f "$script" ] && exec bash "$script" "$@"
done
echo "error: nothing is deployed for '${target:-any environment}'" >&2
exit 1

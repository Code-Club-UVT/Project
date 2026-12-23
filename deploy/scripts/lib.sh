#!/usr/bin/env bash
# Shared helpers. Sourced by the other scripts; not run directly.
#
# These scripts are installed per environment, in <root>/<env>/release/scripts, next to the compose files in
# <root>/<env>/release/stack. A "target" is one of: dev, test, live, proxy. The proxy folder lives only on the server.

set -euo pipefail

ROOT="${UVT_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
NETWORKS=(uvt-dev uvt-test uvt-live)

die() { echo "error: $*" >&2; exit 1; }

# Use docker directly if we may, otherwise through sudo (the ubuntu user is not in the docker group).
if docker info >/dev/null 2>&1; then DOCKER=(docker); else DOCKER=(sudo docker); fi

# check_target <target>: exits unless it is a known target. Sets TARGET and TARGET_DIR.
check_target() {
    TARGET="${1:-}"
    case "$TARGET" in
        dev | test | live | proxy) ;;
        *) die "usage: $0 <dev|test|live|proxy>" ;;
    esac
    TARGET_DIR="$ROOT/$TARGET"
}

# ensure_networks: one Docker network per environment; created once, shared with the proxy.
ensure_networks() {
    for net in "${NETWORKS[@]}"; do
        "${DOCKER[@]}" network inspect "$net" >/dev/null 2>&1 || "${DOCKER[@]}" network create "$net" >/dev/null
    done
}

source "$(dirname "${BASH_SOURCE[0]}")/projects.sh"
source "$(dirname "${BASH_SOURCE[0]}")/passwords.sh"

# dc <compose args...>: docker compose for the current target (call check_target first), with the projects whose
# settings are complete. dc_all includes every project (to pull their images).
dc() { compose_with startable "$@"; }
dc_all() { compose_with all "$@"; }

compose_with() {
    local which="$1"
    shift
    if [ "$TARGET" = proxy ]; then
        "${DOCKER[@]}" compose -f "$ROOT/proxy/docker-compose.yml" --project-directory "$ROOT/proxy" "$@"
        return
    fi
    [ -f "$TARGET_DIR/.env" ] || die "$TARGET_DIR/.env is missing. Run: bash $TARGET_DIR/release/scripts/init.sh $TARGET"
    local stack="$TARGET_DIR/release/stack" projects
    [ -f "$stack/core/compose.yml" ] || die "$TARGET has not been deployed yet ($stack is missing)"
    if [ "$which" = all ]; then projects="$(list_projects "$stack")"; else projects="$(startable_projects "$stack" "$TARGET_DIR/config")"; fi
    # shellcheck disable=SC2086
    compose_files "$stack" $projects
    local compose=("${DOCKER[@]}" compose "${COMPOSE_FILES[@]}" --project-directory "$TARGET_DIR" --env-file "$TARGET_DIR/.env")
    # Before anything starts, the database must answer to the admin password that is in .env now.
    if [ "$1" = up ]; then
        check_passwords "$TARGET_DIR/.env"
        "${compose[@]}" up -d --wait --wait-timeout 120 postgres
        set_admin_password "$TARGET_DIR/.env" "$TARGET-postgres"
    fi
    "${compose[@]}" "$@"
}

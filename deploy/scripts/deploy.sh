#!/usr/bin/env bash
# Called by install.sh: records the image tags of the installed release and starts that version.
#   sudo GHCR_USER=... GHCR_TOKEN=... <env>/release/scripts/deploy.sh <dev|test|live> <release>
# GHCR_USER / GHCR_TOKEN are only needed while the images are private; they are used for the pull and forgotten right after.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
[ "$TARGET" != proxy ] || die "deploy.sh is for dev, test and live"
RELEASE="${2:-}"
[ -n "$RELEASE" ] || die "usage: $0 <dev|test|live> <release>"

cd "$TARGET_DIR"
[ -f .env ] || die "$TARGET_DIR/.env is missing. Run once: bash $TARGET_DIR/release/scripts/init.sh $TARGET"

# The tags live in .env, so a later restart starts the same versions.
set_env() {
    if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >>.env; fi
}
while IFS='=' read -r key value; do
    [ -n "$key" ] && set_env "$key" "$value"
done <"$TARGET_DIR/release/tags.env"
set_env RELEASE "$RELEASE"

if [ -n "${GHCR_TOKEN:-}" ]; then
    echo "$GHCR_TOKEN" | "${DOCKER[@]}" login ghcr.io -u "${GHCR_USER:?GHCR_USER is required with GHCR_TOKEN}" --password-stdin
    trap '"${DOCKER[@]}" logout ghcr.io >/dev/null 2>&1 || true' EXIT
fi

ensure_networks
dc_all pull

# A project other than core whose settings are incomplete is not started (and an older version of it is removed).
stack="$TARGET_DIR/release/stack"
for project in $(list_projects "$stack"); do
    [ "$project" != core ] || continue
    if ! problems="$(project_problems "$stack" "$TARGET_DIR/config" "$project")"; then
        echo "::warning::$TARGET: project '$project' was NOT started: $(printf '%s' "$problems" | tr '\n' ';')"
    fi
done
dc up -d --remove-orphans --wait --wait-timeout 240
dc ps

# The proxy is shared by all environments and its files live only on the server: make sure it runs.
TARGET=proxy
dc up -d

"${DOCKER[@]}" image prune -f >/dev/null
echo "deployed ${1} @ $RELEASE"

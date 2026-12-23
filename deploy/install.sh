#!/usr/bin/env bash
# Installs an uploaded release (this folder: <root>/incoming/<env>-<release>) for one environment and starts it.
#   sudo GHCR_USER=... GHCR_TOKEN=... bash install.sh <dev|test|live> <release>
# Writes only <env>/release (the one before is kept as release.prev) and scripts/ctl.sh. Never touches .env, config/,
# data/, backups/ or proxy/. If a check fails, nothing is changed.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${UVT_ROOT:-$(cd "$SRC/../.." && pwd)}"

die() { echo "error: $*" >&2; exit 1; }

env="${1:-}" release="${2:-}"
case "$env" in dev | test | live) ;; *) die "usage: $0 <dev|test|live> <release>" ;; esac
[ -n "$release" ] || die "usage: $0 <dev|test|live> <release>"

for f in tags.env stack/core/{compose.yml,migrate.sh,db-setup.sh,grants.sql} \
    scripts/{lib,projects,ctl,deploy,init,check-config,dispatch}.sh; do
    [ -s "$SRC/$f" ] || die "incomplete upload: $f is missing"
done
source "$SRC/scripts/projects.sh"

# The image tag of every project, checked before it is used.
! grep -qvE '^IMAGE_TAG_[A-Z0-9_]+=[A-Za-z0-9._-]+$' "$SRC/tags.env" || die "tags.env has an unexpected line; nothing was changed"
for project in $(list_projects "$SRC/stack"); do
    grep -q "^IMAGE_TAG_$(printf '%s' "$project" | tr 'a-z-' 'A-Z_')=" "$SRC/tags.env" || die "tags.env has no tag for $project; nothing was changed"
done

dir="$ROOT/$env"
owner="${SUDO_USER:-$(id -un)}"

if [ -f "$dir/.env" ]; then
    if docker info >/dev/null 2>&1; then docker=(docker); else docker=(sudo docker); fi
    # Core must be complete. Other projects with incomplete settings are left out (deploy.sh reports them).
    project_problems "$SRC/stack" "$dir/config" core \
        || die "add the settings above to $env/config, then run the deployment again; nothing was changed"
    # shellcheck disable=SC2046
    compose_files "$SRC/stack" $(startable_projects "$SRC/stack" "$dir/config")
    # docker may run through sudo, which drops the environment: the tags go in as a second env file.
    "${docker[@]}" compose "${COMPOSE_FILES[@]}" --project-directory "$dir" --env-file "$dir/.env" --env-file "$SRC/tags.env" config -q \
        || die "the new compose files are not valid for $env; nothing was changed"
fi

mkdir -p "$dir" "$ROOT/scripts"
rm -rf "$dir/release.new"
mkdir "$dir/release.new"
cp -r "$SRC/stack" "$SRC/scripts" "$SRC/tags.env" "$dir/release.new/"
if [ -d "$dir/release" ]; then
    rm -rf "$dir/release.prev"
    mv "$dir/release" "$dir/release.prev"
fi
mv "$dir/release.new" "$dir/release"

cp "$SRC/scripts/dispatch.sh" "$ROOT/scripts/ctl.sh.new"
mv "$ROOT/scripts/ctl.sh.new" "$ROOT/scripts/ctl.sh"
chown "$owner" "$dir" "$ROOT/scripts" 2>/dev/null || true
chown -R "$owner" "$dir/release" "$ROOT/scripts/ctl.sh" 2>/dev/null || true

[ -f "$dir/.env" ] || die "files installed, but $env is not set up yet. Run: bash $dir/release/scripts/init.sh $env, then deploy again"
exec bash "$dir/release/scripts/deploy.sh" "$env" "$release"

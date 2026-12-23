#!/usr/bin/env bash
# Gathers what a deployment uploads: install.sh, the scripts and every project's deploy folder as stack/<project>.
#   bash deploy/pack.sh <out-dir>
set -euo pipefail

DEPLOY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(dirname "$DEPLOY")"
out="${1:?usage: pack.sh <out-dir>}"

mkdir -p "$out/stack"
# The image tag of every project (TAGS_FILE replaces the computed ones, for tests).
if [ -n "${TAGS_FILE:-}" ]; then cp "$TAGS_FILE" "$out/tags.env"; else bash "$DEPLOY/tags.sh" >"$out/tags.env"; fi
cp -r "$DEPLOY/install.sh" "$DEPLOY/scripts" "$out/"
for compose in "$REPO"/*/deploy/compose.yml; do
    dir="$(dirname "$compose")"
    project="$(basename "$(dirname "$dir")")"
    cp -r "$dir" "$out/stack/$project"
done

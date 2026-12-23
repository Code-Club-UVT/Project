#!/usr/bin/env bash
# Prints the images as a JSON array of {name, tag, dockerfile, target}, read from every project's compose files
# (the build sections are in <project>/deploy/compose.local.yml). Needs docker compose and jq.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
files=()
for project in core $(cd "$REPO" && ls -d */deploy/compose.yml | cut -d/ -f1 | grep -vx core); do
    files+=(-f "$REPO/$project/deploy/compose.yml" -f "$REPO/$project/deploy/compose.local.yml")
done

# IMAGE_TAG_<PROJECT> for every project.
set -a
eval "$(bash "$REPO/deploy/tags.sh")"
set +a

# Listing needs no real passwords, but the compose files require them.
for name in ADMIN IDENTITY CORE EMAIL GATEWAY; do export "PG_${name}_PASSWORD=x"; done
ENV_NAME=ci REGISTRY=r docker compose "${files[@]}" --project-directory "$REPO/local-deploy" config --format json |
    jq -c '[.services[] | select(.build) | (.image | ltrimstr("r/") | split(":")) as [$name, $tag] |
        {name: $name, tag: $tag, dockerfile: .build.dockerfile, target: (.build.target // "")}]'

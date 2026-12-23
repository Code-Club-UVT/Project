#!/usr/bin/env bash
# Prints one line per project, IMAGE_TAG_<PROJECT>=src-<hash>: a fingerprint of what its images are built from (the
# project's folder and common/, without docs and without deploy/ except the build instructions). The same source gives
# the same tag, so a deployment leaves the containers of an unchanged project running. Uses the committed files.
#   bash deploy/tags.sh
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO"
for compose in */deploy/compose.yml; do
    project="${compose%%/*}"
    hash="$(git ls-tree -r HEAD -- "$project" common |
        awk -F'\t' -v p="$project/deploy/" '$2 !~ /(^|\/)docs\// && $2 !~ /\.md$/ && (index($2, p) != 1 || $2 == p "compose.local.yml")' |
        sha256sum | cut -c1-20)"
    echo "IMAGE_TAG_$(printf '%s' "$project" | tr 'a-z-' 'A-Z_')=src-$hash"
done

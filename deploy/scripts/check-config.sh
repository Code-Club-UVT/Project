#!/usr/bin/env bash
# Checks that every setting of the templates exists in an environment's config. Extra settings are fine.
# Prints names only, never values.
#   check-config.sh <templates-dir> <config-dir> <service>...     services without a template are skipped
set -euo pipefail

[ $# -ge 2 ] || { echo "usage: $0 <templates-dir> <config-dir> <service>..." >&2; exit 2; }
templates="$1" config="$2"
shift 2

# Leaf paths of a JSON document, one per line, as Section.Key (array items are not settings of their own).
paths() { jq -r 'paths(type != "object" and type != "array") | select(all(.[]; type == "string")) | join(".")' | tr -d '\r' | sort -u; }

bad=0
for service in "$@"; do
    template="$templates/$service.json"
    [ -f "$template" ] || continue
    file="$config/$service.json"
    if [ ! -f "$file" ]; then echo "$service.json: missing file"; bad=1; continue; fi
    if ! jq empty "$file" >/dev/null 2>&1; then echo "$service.json: not valid JSON"; bad=1; continue; fi
    if grep -qE '@[A-Z_]+@' "$file"; then echo "$service.json: has unfilled @PLACEHOLDERS@"; bad=1; continue; fi
    # Unquoted placeholders are not JSON: give them a value before parsing.
    wanted="$(sed 's/: *@SMTP_ENABLED@/: false/' "$template" | paths)"
    # An array in the config counts as present under its own name.
    have="$(jq -r 'paths | select(all(.[]; type == "string")) | join(".")' "$file" | tr -d '\r' | sort -u)"
    while IFS= read -r path; do
        [ -z "$path" ] && continue
        grep -qxF -- "$path" <<<"$have" || { echo "$service.json: missing $path"; bad=1; }
    done <<<"$wanted"
done
exit $bad

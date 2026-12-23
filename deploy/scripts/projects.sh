#!/usr/bin/env bash
# Which projects a release holds and which of them can run. Sourced; not run directly.
# A release has one folder per project (<stack>/<project>/compose.yml). "core" is the platform itself.

PROJECTS_SH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# list_projects <stack>: core first, then the others by name.
list_projects() {
    local dir name
    echo core
    for dir in "$1"/*/; do
        name="$(basename "$dir")"
        [ "$name" != core ] && [ -f "$dir/compose.yml" ] && echo "$name"
    done
    return 0
}

# compose_services <compose.yml>: the names of the services it defines.
compose_services() { sed -n '/^services:/,$ s/^  \([a-z0-9-]*\):[[:space:]]*$/\1/p' "$1" | tr -d '\r'; }

# project_services <stack> <project>: the services that have a config template.
project_services() {
    local f
    for f in "$1/$2"/templates/*.json; do
        [ -f "$f" ] && basename "$f" .json
    done
    return 0
}

# project_problems <stack> <config-dir> <project>: what keeps the project from starting, one line each. Exit 1 if any.
project_problems() {
    local services
    services="$(project_services "$1" "$3")"
    [ -n "$services" ] || return 0
    # shellcheck disable=SC2086
    bash "$PROJECTS_SH_DIR/check-config.sh" "$1/$3/templates" "$2" $services
}

# startable_projects <stack> <config-dir>: core always (a deployment checks it first), the others only when complete.
startable_projects() {
    local project
    for project in $(list_projects "$1"); do
        if [ "$project" = core ] || project_problems "$1" "$2" "$project" >/dev/null; then echo "$project"; fi
    done
}

# compose_files <stack> <project>...: sets the array COMPOSE_FILES to the -f arguments.
compose_files() {
    local stack="$1" project
    shift
    COMPOSE_FILES=()
    for project in "$@"; do
        COMPOSE_FILES+=(-f "$stack/$project/compose.yml")
    done
    return 0
}

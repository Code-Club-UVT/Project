#!/usr/bin/env bash
# One entry point for the everyday operations of an environment. Builds on lib.sh (same targets, networks and compose
# files as up.sh, down.sh, restart.sh), which keep working unchanged.
#
#   scripts/ctl.sh <action> <target> [service] [options]       target: dev | test | live | proxy
#
# Actions:
#   status [target]            containers (of one target, or all)
#   health <target>            healthy / not healthy per service; exit 1 if anything is wrong
#   up <target> [service]      start / update to the current .env and wait until healthy
#   down <target> [service]    stop and remove (one service, or the whole target)
#   restart <target> <service> docker restart: same container, same image (does not re-read .env or a replaced config file)
#   recreate <target> [service] recreate from the current .env and config (use after editing them); the migration jobs may run
#                              again (they apply only new migrations); never forces the database
#   recreate-project <target> <project>  recreate the running services of one project (jobs and database left alone)
#   logs <target> [service] [-f] [--tail N] [--since 10m]
#   config-check <target> [service]   config/*.json parse as JSON and hold no CHANGE-ME value
#   psql <target>              database shell
#   sh <target> <service>      shell in a container
#   list <target>              one line per service, separated by |: service|state|health|exit-code|status|image|project
#                              ("missing" as the state for a service that is not created); for programs, not people
#   config-list <target>       every config the release expects: project|service|state|detail (ok, missing, incomplete)
#   config-show <target> <service>    prints config/<service>.json
#   config-template <target> <service>  prints the template of that config
#   config-write <target> <service>   replaces (or creates) config/<service>.json with stdin: valid JSON without CHANGE-ME
#                                     or @PLACEHOLDERS@; a backup is written first; does not restart anything
#   env-show <target>          prints <target>/.env
#   env-write <target>         replaces <target>/.env with stdin (KEY=value lines and comments only), with a backup
#
# Live: down, restart, recreate, up, config-write and env-write ask for the word "live" on a terminal, or need --yes
# (config-write and env-write read their content from stdin, so on live they always need --yes).
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

TARGETS="dev test live proxy"

usage() { sed -n '2,/^source/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//' >&2; exit 2; }

has_word() { local w; for w in $2; do [ "$w" = "$1" ] && return 0; done; return 1; }

# --- arguments ---------------------------------------------------------------------------------------------------
ACTION="${1:-}"
[ -n "$ACTION" ] || usage
shift

YES=0 FOLLOW=0 TAIL=100 SINCE=""
POSITIONAL=()
while [ $# -gt 0 ]; do
    case "$1" in
        --yes) YES=1 ;;
        -f) FOLLOW=1 ;;
        --tail) shift; [[ "${1:-}" =~ ^[0-9]+$ ]] || die "--tail needs a number"; TAIL="$1" ;;
        --since) shift; [[ "${1:-}" =~ ^[0-9]+[smhd]$ ]] || die "--since needs a value like 30s, 10m, 2h or 1d"; SINCE="$1" ;;
        -*) die "unknown option: $1" ;;
        *) POSITIONAL+=("$1") ;;
    esac
    shift
done
ARG_TARGET="${POSITIONAL[0]:-}"
SERVICE="${POSITIONAL[1]:-}"
[ "${#POSITIONAL[@]}" -le 2 ] || die "too many arguments"

# status without a target lists everything; every other action needs a known target.
if [ "$ACTION" = status ] && [ -z "$ARG_TARGET" ]; then
    "${DOCKER[@]}" ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
    exit 0
fi
has_word "$ARG_TARGET" "$TARGETS" || die "unknown target '$ARG_TARGET' (use: $TARGETS)"
check_target "$ARG_TARGET"
ensure_networks

# --- helpers -----------------------------------------------------------------------------------------------------
# Only services that exist in the compose files of this target (with the active profiles) may be named.
check_service() {
    local known
    known="$(dc config --services | tr '\n' ' ')"
    has_word "$1" "$known" || die "unknown service '$1' in $TARGET (known: $known)"
}

# Asks for the word "live" before something that changes live.
confirm_live() {
    [ "$TARGET" = live ] || return 0
    [ "$YES" = 1 ] && return 0
    [ -t 0 ] || die "live: no terminal to ask on, add --yes"
    local answer
    read -r -p "This changes live. Type live to continue: " answer
    [ "$answer" = live ] || die "cancelled"
}

is_job() { case "$1" in migrate-* | db-setup) return 0 ;; esac; return 1; }

# Services that a restart may force to be recreated: not the one-shot jobs (migrations) and not the database. Compose
# still re-runs the jobs, in order, when their image or settings changed (the plain "up" first).
restartable() { local s; for s in "$@"; do is_job "$s" || [ "$s" = postgres ] || echo "$s"; done; }

# restart_services <service>...: applies what is pending (with its migrations), then recreates exactly these containers,
# so they read their config files and .env again.
restart_services() {
    local chosen
    chosen="$(restartable "$@" | tr '\n' ' ')"
    [ -n "$chosen" ] || die "nothing to restart: jobs and the database are never forced"
    # shellcheck disable=SC2086
    dc up -d --wait --wait-timeout 240 $chosen
    # shellcheck disable=SC2086
    dc up -d --force-recreate --no-deps --wait --wait-timeout 240 $chosen
}

# Waits until a restarted service runs and, when it has a health check, is healthy.
wait_healthy() {
    local svc="$1" i line state health
    for i in $(seq 1 60); do
        line="$(dc ps -a --format '{{.State}}|{{.Health}}' "$svc" | head -n 1)"
        state="${line%%|*}"
        health="${line#*|}"
        if [ "$state" = running ] && { [ -z "$health" ] || [ "$health" = healthy ]; }; then
            echo "$svc: running${health:+, $health}"
            return 0
        fi
        sleep 2
    done
    die "$svc is not healthy after 120 s (state: ${state:-?}, health: ${health:-none}); see: scripts/ctl.sh logs $TARGET $svc"
}

# The config files of the running services (or of one service) must parse and hold no placeholder. Projects that are not
# started because of their settings do not block the rest.
config_check() {
    local dir="$TARGET_DIR/config" services s f bad=0
    [ -d "$dir" ] || { echo "$TARGET has no config folder, nothing to check"; return 0; }
    services="${1:-$(dc config --services)}"
    for s in $services; do
        f="$dir/$s.json"
        [ -f "$f" ] || continue
        if ! jq empty "$f" 2>/dev/null; then echo "BAD   $s.json: not valid JSON"; bad=1
        elif grep -qE 'CHANGE-ME|@[A-Z_]+@' "$f"; then echo "BAD   $s.json: still has a placeholder value"; bad=1
        else echo "ok    $s.json"; fi
    done
    return $bad
}

# template_of <service>: sets TEMPLATE to the service's config template (any project, started or not).
template_of() {
    [ "$TARGET" != proxy ] || die "the proxy has no config/*.json"
    [[ "$1" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || die "a service name is needed"
    local f
    for f in "$TARGET_DIR"/release/stack/*/templates/"$1".json; do
        [ -f "$f" ] && { TEMPLATE="$f"; return 0; }
    done
    die "no project has a config for '$1'"
}

# replace_file <path> <json|env>: replaces an existing file with stdin, after checking the content and keeping a backup
# (<path>.bak-<time>). The new file is written next to the old one and moved over it, so a reader sees one or the other.
replace_file() {
    local path="$1" kind="$2" tmp backup
    tmp="$(mktemp "$path.new.XXXXXX")"
    trap 'rm -f "$tmp"' EXIT # die exits the script, so clean up on exit, not on return
    cat >"$tmp"
    [ -s "$tmp" ] || die "the new content is empty, nothing was changed"
    if [ "$kind" = json ]; then
        jq empty "$tmp" 2>/dev/null || die "the new content is not valid JSON, nothing was changed"
        ! grep -qE 'CHANGE-ME|@[A-Z_]+@' "$tmp" || die "the new content still has a placeholder value, nothing was changed"
    else
        ! grep -q -v -E '^[A-Za-z_][A-Za-z0-9_]*=|^#|^[[:space:]]*$' "$tmp" || die "the new .env has a line that is not KEY=value or a comment, nothing was changed"
    fi
    backup=""
    if [ -f "$path" ]; then
        backup="$path.bak-$(date +%Y%m%d-%H%M%S)"
        cp -p "$path" "$backup"
        chmod --reference="$path" "$tmp" 2>/dev/null || true
    else
        chmod 644 "$tmp"
    fi
    mv "$tmp" "$path"
    trap - EXIT
    echo "written: $path${backup:+ (backup: $(basename "$backup"))}"
}

# --- actions -----------------------------------------------------------------------------------------------------
case "$ACTION" in
    status)
        dc ps -a --format 'table {{.Service}}\t{{.State}}\t{{.Status}}\t{{.Image}}' ${SERVICE:+"$SERVICE"}
        ;;

    health)
        known="$(dc config --services)"
        ps="$(dc ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}')"
        bad=0
        for svc in $known; do
            line="$(printf '%s\n' "$ps" | grep "^$svc|" | head -n 1 || true)"
            if [ -z "$line" ]; then echo "BAD   $svc: not created"; bad=1; continue; fi
            IFS='|' read -r _ state health code <<<"$line"
            if is_job "$svc"; then
                if [ "$state" = exited ] && [ "$code" = 0 ]; then echo "ok    $svc: finished"; else echo "BAD   $svc: $state (exit code $code)"; bad=1; fi
            elif [ "$state" = running ] && { [ -z "$health" ] || [ "$health" = healthy ]; }; then
                echo "ok    $svc: running${health:+, $health}"
            else
                echo "BAD   $svc: $state${health:+, $health}"; bad=1
            fi
        done
        exit $bad
        ;;

    up)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        confirm_live
        if [ -n "$SERVICE" ]; then
            dc up -d --wait --wait-timeout 240 "$SERVICE"
        else
            dc up -d --remove-orphans --wait --wait-timeout 240
        fi
        dc ps
        ;;

    down)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        confirm_live
        if [ -n "$SERVICE" ]; then
            dc stop "$SERVICE"
            dc rm -f "$SERVICE"
        else
            dc down --remove-orphans
        fi
        ;;

    restart)
        [ -n "$SERVICE" ] || die "restart needs a service (use recreate for the whole target)"
        check_service "$SERVICE"
        confirm_live
        dc restart "$SERVICE"
        wait_healthy "$SERVICE"
        ;;

    recreate)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        config_check "$SERVICE" || die "fix the configuration first (nothing was changed)"
        confirm_live
        # shellcheck disable=SC2046
        restart_services ${SERVICE:-$(dc config --services)}
        dc ps
        ;;

    recreate-project)
        [ "$TARGET" != proxy ] || die "the proxy has no projects"
        [[ "$SERVICE" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || die "recreate-project needs a project name"
        compose="$TARGET_DIR/release/stack/$SERVICE/compose.yml"
        [ -f "$compose" ] || die "there is no project '$SERVICE'"
        services="$(compose_services "$compose" | tr '\n' ' ')"
        known=" $(dc config --services | tr '\n' ' ')"
        for s in $services; do
            has_word "$s" "$known" || die "$SERVICE is not started: its settings are incomplete (see config-list)"
        done
        for s in $(restartable $services); do config_check "$s" || die "fix the configuration first (nothing was changed)"; done
        confirm_live
        # shellcheck disable=SC2086
        restart_services $services
        dc ps
        ;;

    logs)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        args=(--tail "$TAIL")
        [ -z "$SINCE" ] || args+=(--since "$SINCE")
        [ "$FOLLOW" = 0 ] || args+=(-f)
        dc logs "${args[@]}" ${SERVICE:+"$SERVICE"}
        ;;

    config-check)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        config_check "$SERVICE"
        ;;

    psql)
        [ "$TARGET" != proxy ] || die "the proxy has no database"
        "${DOCKER[@]}" exec -it "$TARGET-postgres" psql -U postgres -d platform
        ;;

    sh)
        [ -n "$SERVICE" ] || die "sh needs a service"
        check_service "$SERVICE"
        dc exec "$SERVICE" sh -c 'command -v bash >/dev/null 2>&1 && exec bash || exec sh'
        ;;

    list)
        known="$(dc config --services)"
        ps="$(dc ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}|{{.Status}}|{{.Image}}')"
        for svc in $known; do
            line="$(printf '%s\n' "$ps" | grep "^$svc|" | head -n 1 || true)"
            [ -n "$line" ] || line="$svc|missing||||"
            project=""
            for compose in "$TARGET_DIR"/release/stack/*/compose.yml; do
                [ -f "$compose" ] && has_word "$svc" "$(compose_services "$compose" | tr '\n' ' ')" && project="$(basename "$(dirname "$compose")")"
            done
            printf '%s|%s\n' "$line" "$project"
        done
        ;;

    config-list)
        [ "$TARGET" != proxy ] || die "the proxy has no config/*.json"
        stack="$TARGET_DIR/release/stack"
        for project in $(list_projects "$stack"); do
            problems="$(project_problems "$stack" "$TARGET_DIR/config" "$project" || true)"
            for service in $(project_services "$stack" "$project"); do
                line="$(printf '%s\n' "$problems" | grep "^$service\.json:" | sed "s/^$service\.json: //" | tr '\n' ';' | sed 's/;$//' || true)"
                if [ -z "$line" ]; then state=ok; elif [ "$line" = "missing file" ]; then state=missing; else state=incomplete; fi
                printf '%s|%s|%s|%s\n' "$project" "$service" "$state" "$line"
            done
        done
        ;;

    config-show)
        template_of "$SERVICE"
        [ -f "$TARGET_DIR/config/$SERVICE.json" ] || die "$SERVICE has no config file yet"
        cat "$TARGET_DIR/config/$SERVICE.json"
        ;;

    config-template)
        template_of "$SERVICE"
        sed 's/: *@SMTP_ENABLED@/: false/' "$TEMPLATE"
        ;;

    config-write)
        template_of "$SERVICE"
        confirm_live
        replace_file "$TARGET_DIR/config/$SERVICE.json" json
        ;;

    env-show)
        [ "$TARGET" != proxy ] || die "the proxy has no .env"
        [ -z "$SERVICE" ] || die "env-show takes no service"
        cat "$TARGET_DIR/.env"
        ;;

    env-write)
        [ "$TARGET" != proxy ] || die "the proxy has no .env"
        [ -z "$SERVICE" ] || die "env-write takes no service"
        [ -f "$TARGET_DIR/.env" ] || die "$TARGET_DIR/.env does not exist"
        confirm_live
        replace_file "$TARGET_DIR/.env" env
        ;;

    *)
        die "unknown action '$ACTION'"
        ;;
esac

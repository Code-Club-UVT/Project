#!/usr/bin/env bash
# One entry point for the everyday operations of the local stack, with the same verbs and compose files as the server's scripts/ctl.sh.
# Run it from anywhere:  local-deploy/ctl.sh <action> [service] [options]    (PowerShell: local-deploy\ctl.ps1 ...)
#
# Actions:
#   status [service]           containers with state and health
#   health                     ok / BAD per service; exit 1 if anything is wrong
#   up [service]               start (builds what is missing) and wait until healthy
#   down [service]             stop and remove the containers (the database stays)
#   restart <service>          docker restart: same container and image
#   recreate [service]         recreate the containers from the current settings and compose files (no rebuild)
#   recreate-project <project> recreate the services of one project
#   rebuild <service>          rebuild the image from the source and recreate it (after a code change)
#   logs [service] [-f] [--tail N] [--since 10m]
#   psql                       database shell (user postgres)
#   sh <service>               shell in a container
#   reset                      DELETE the database and start from scratch (asks first; --yes skips the question)
#   list                       one line per service, separated by |: service|state|health|exit-code|status|image|project (for programs)
#   config-list                every config the projects expect: project|service|state|detail
#   config-show <service>      prints config/<service>.json
#   config-template <service>  prints the template of that config
#   config-write <service>     replaces (or creates) config/<service>.json with stdin, keeping a copy
#   env-show                   prints .env
#   env-write                  replaces .env with stdin (KEY=value lines and comments only), keeping a .env.bak-<time> copy
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

die() { echo "error: $*" >&2; exit 1; }
usage() { sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//' >&2; exit 2; }
has_word() { local w; for w in $2; do [ "$w" = "$1" ] && return 0; done; return 1; }

command -v docker >/dev/null 2>&1 || die "docker is not installed or not on the PATH"
# The same compose files as the servers, plus what differs on a PC. Projects are the */deploy folders of the repository.
export CORE_DIR=../core/deploy
DOCKER=(docker)
source ../deploy/scripts/passwords.sh
# Local images are all tagged "local".
for compose in ../*/deploy/compose.yml; do
    project="${compose#../}"
    export "IMAGE_TAG_$(printf '%s' "${project%%/*}" | tr 'a-z-' 'A-Z_')=local"
done

# compose_services <compose.yml>: the names of the services it defines.
compose_services() { sed -n '/^services:/,$ s/^  \([a-z0-9-]*\):[[:space:]]*$/\1/p' "$1" | tr -d '\r'; }

dc() {
    local files=() project compose
    for compose in ../core/deploy/compose.yml ../*/deploy/compose.yml; do
        project="${compose%/compose.yml}"
        case " ${files[*]} " in *" $compose "*) continue ;; esac
        files+=(-f "$compose" -f "$project/compose.local.yml")
    done
    local run=(docker compose "${files[@]}" -f compose.local.yml --project-directory . --env-file .env)
    if [ "$1" = up ]; then
        check_passwords .env
        "${run[@]}" up -d --wait --wait-timeout 120 postgres
        set_admin_password .env local-postgres
    fi
    "${run[@]}" "$@"
}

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
[ "${#POSITIONAL[@]}" -le 1 ] || die "too many arguments"
SERVICE="${POSITIONAL[0]:-}"

# --- helpers -----------------------------------------------------------------------------------------------------
need_env() { [ -f .env ] && [ -f config/identity-api.json ] || die "the settings are missing: run 'node init.mjs' first"; }

docker_running() { docker info >/dev/null 2>&1 || die "the Docker daemon is not running (start Docker Desktop)"; }

check_service() {
    local known
    known="$(dc config --services | tr '\n' ' ')"
    has_word "$1" "$known" || die "unknown service '$1' (known: $known)"
}

is_job() { case "$1" in migrate-* | db-setup) return 0 ;; esac; return 1; }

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
    die "$svc is not healthy after 120 s (state: ${state:-?}, health: ${health:-none}); see: ctl.sh logs $svc"
}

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

# --- actions -----------------------------------------------------------------------------------------------------
# The config files need no Docker.
case "$ACTION" in
    config-list | config-show | config-template | config-write)
        need_env
        exec node config.mjs "${ACTION#config-}" ${SERVICE:+"$SERVICE"}
        ;;
esac

need_env
docker_running

case "$ACTION" in
    status)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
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
        if [ -n "$SERVICE" ]; then
            dc up -d --wait --wait-timeout 240 "$SERVICE"
        else
            dc up -d --wait --wait-timeout 240
        fi
        dc ps
        ;;

    down)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        if [ -n "$SERVICE" ]; then
            dc stop "$SERVICE"
            dc rm -f "$SERVICE"
        else
            dc down --remove-orphans
        fi
        ;;

    restart)
        [ -n "$SERVICE" ] || die "restart needs a service (use recreate for everything)"
        check_service "$SERVICE"
        dc restart "$SERVICE"
        wait_healthy "$SERVICE"
        ;;

    recreate)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        # shellcheck disable=SC2046
        restart_services ${SERVICE:-$(dc config --services)}
        dc ps
        ;;

    recreate-project)
        compose="../$SERVICE/deploy/compose.yml"
        [[ "$SERVICE" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] && [ -f "$compose" ] || die "there is no project '$SERVICE'"
        # shellcheck disable=SC2046
        restart_services $(compose_services "$compose")
        dc ps
        ;;

    rebuild)
        [ -n "$SERVICE" ] || die "rebuild needs a service"
        check_service "$SERVICE"
        dc up -d --build --no-deps --wait --wait-timeout 240 "$SERVICE"
        ;;

    logs)
        [ -z "$SERVICE" ] || check_service "$SERVICE"
        args=(--tail "$TAIL")
        [ -z "$SINCE" ] || args+=(--since "$SINCE")
        [ "$FOLLOW" = 0 ] || args+=(-f)
        dc logs "${args[@]}" ${SERVICE:+"$SERVICE"}
        ;;

    psql)
        # With a terminal: interactive. Without one (a pipe): -i only, so `echo "select 1" | ctl.sh psql` works.
        if [ -t 0 ]; then docker exec -it local-postgres psql -U postgres -d platform; else docker exec -i local-postgres psql -U postgres -d platform; fi
        ;;

    sh)
        [ -n "$SERVICE" ] || die "sh needs a service"
        check_service "$SERVICE"
        if [ -t 0 ]; then
            dc exec "$SERVICE" sh -c 'command -v bash >/dev/null 2>&1 && exec bash || exec sh'
        else
            dc exec -T "$SERVICE" sh -c 'command -v bash >/dev/null 2>&1 && exec bash || exec sh'
        fi
        ;;

    reset)
        if [ "$YES" != 1 ]; then
            [ -t 0 ] || die "no terminal to ask on, add --yes"
            read -r -p "This deletes the local database and all its data. Type reset to continue: " answer
            [ "$answer" = reset ] || die "cancelled"
        fi
        dc down -v --remove-orphans
        echo "Done. Start again with: ctl.sh up"
        ;;

    list)
        known="$(dc config --services)"
        ps="$(dc ps -a --format '{{.Service}}|{{.State}}|{{.Health}}|{{.ExitCode}}|{{.Status}}|{{.Image}}')"
        for svc in $known; do
            line="$(printf '%s\n' "$ps" | grep "^$svc|" | head -n 1 || true)"
            [ -n "$line" ] || line="$svc|missing||||"
            project=""
            for compose in ../*/deploy/compose.yml; do
                has_word "$svc" "$(compose_services "$compose" | tr '\n' ' ')" && { project="${compose#../}"; project="${project%%/*}"; }
            done
            printf '%s|%s\n' "$line" "$project"
        done
        ;;

    env-show)
        cat .env
        ;;

    env-write)
        tmp="$(mktemp ".env.new.XXXXXX")"
        trap 'rm -f "$tmp"' EXIT
        cat >"$tmp"
        [ -s "$tmp" ] || die "the new content is empty, nothing was changed"
        ! grep -q -v -E '^[A-Za-z_][A-Za-z0-9_]*=|^#|^[[:space:]]*$' "$tmp" || die "a line is not KEY=value or a comment, nothing was changed"
        backup=".env.bak-$(date +%Y%m%d-%H%M%S)"
        cp -p .env "$backup"
        mv "$tmp" .env
        echo "written: .env (backup: $backup)"
        ;;

    *)
        die "unknown action '$ACTION'"
        ;;
esac

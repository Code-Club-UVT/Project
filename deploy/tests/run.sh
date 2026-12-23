#!/usr/bin/env bash
# Tests of the deployment scripts: bash deploy/tests/run.sh (needs jq; docker is replaced by a stub).
set -uo pipefail

DEPLOY="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
failures=0

ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1: $2"; failures=$((failures + 1)); }

# The tags a pack would compute (the test copy may not be a git checkout).
printf 'IMAGE_TAG_CORE=src-core1\nIMAGE_TAG_MOCK=src-mock1\n' >"$TMP/tags.env"
export TAGS_FILE="$TMP/tags.env"

# A docker that answers "config --services" and records everything else.
mkdir "$TMP/bin"
cat >"$TMP/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$DOCKER_LOG"
case "$*" in *"config --services"*) echo gateway ;; "exec -i"*) cat >/dev/null ;; esac
STUB
chmod +x "$TMP/bin/docker"
export PATH="$TMP/bin:$PATH" DOCKER_LOG="$TMP/docker.log"

# --- check-config.sh ---
mkdir "$TMP/t" "$TMP/c"
echo '{"Identity":{"InternalKey":"@KEY@","InternalUrl":"u"},"Smtp":{"Enabled": @SMTP_ENABLED@},"Cors":{"Origins":["a"]}}' >"$TMP/t/gateway.json"
check() { bash "$DEPLOY/scripts/check-config.sh" "$TMP/t" "$TMP/c" gateway postgres 2>&1; }
config() { echo "$1" >"$TMP/c/gateway.json"; }

config '{"Identity":{"InternalKey":"s3cret","InternalUrl":"u"},"Smtp":{"Enabled":true},"Cors":{"Origins":["a","b"]},"Extra":1}'
if out="$(check)"; then ok complete_config_with_extra_keys_passes; else fail complete_config_with_extra_keys_passes "$out"; fi

config '{"Identity":{"InternalUrl":"s3cret"},"Smtp":{"Enabled":true},"Cors":{"Origins":[]}}'
out="$(check)" && fail missing_nested_key_is_named "passed" || {
    [ "$out" = "gateway.json: missing Identity.InternalKey" ] && ok missing_nested_key_is_named || fail missing_nested_key_is_named "$out"
}
case "$out" in *s3cret*) fail values_are_never_printed "$out" ;; *) ok values_are_never_printed ;; esac

rm "$TMP/c/gateway.json"
out="$(check)" && fail missing_file_fails "passed" || { [ "$out" = "gateway.json: missing file" ] && ok missing_file_fails || fail missing_file_fails "$out"; }

# --- install.sh ---
# new_root: a server folder with an initialised dev and test, and an upload of the real files.
new_root() {
    R="$TMP/root"; rm -rf "$R"; mkdir -p "$R/incoming/x" "$R/proxy"
    bash "$DEPLOY/pack.sh" "$R/incoming/x"
    echo caddy >"$R/proxy/Caddyfile"
    for e in dev test; do
        mkdir -p "$R/$e/config" "$R/$e/release"
        echo old >"$R/$e/release/marker"
        printf 'ENV_NAME=%s\nRELEASE=old\n' "$e" >"$R/$e/.env"
        for n in ADMIN IDENTITY CORE EMAIL GATEWAY; do echo "PG_${n}_PASSWORD=pw$n" >>"$R/$e/.env"; done
    done
    # A complete core: every template copied with its placeholders filled.
    for f in "$R"/incoming/x/stack/core/templates/*.json; do
        sed 's/: *@SMTP_ENABLED@/: false/; s/@[A-Z_]*@/x/g' "$f" >"$R/dev/config/$(basename "$f")"
    done
    : >"$DOCKER_LOG"
}
install() { UVT_ROOT="$R" bash "$R/incoming/x/install.sh" "$@" 2>&1; }

new_root
if out="$(install dev abc)"; then ok install_succeeds; else fail install_succeeds "$out"; fi
grep -qx 'RELEASE=abc' "$R/dev/.env" && ok release_recorded || fail release_recorded "not written"
grep -qx 'IMAGE_TAG_CORE=src-core1' "$R/dev/.env" && grep -qx 'IMAGE_TAG_MOCK=src-mock1' "$R/dev/.env" && ok project_tags_recorded || fail project_tags_recorded "not written"
[ -f "$R/dev/release/stack/core/compose.yml" ] && [ -f "$R/dev/release.prev/marker" ] && ok previous_release_kept || fail previous_release_kept "missing"
[ -f "$R/test/release/marker" ] && grep -qx 'RELEASE=old' "$R/test/.env" && [ "$(cat "$R/proxy/Caddyfile")" = caddy ] \
    && ok other_environments_and_proxy_untouched || fail other_environments_and_proxy_untouched "changed"
[ -f "$R/scripts/ctl.sh" ] && ok dispatcher_installed || fail dispatcher_installed "missing"
out="$(bash "$R/scripts/ctl.sh" health test 2>&1)"; case "$out" in *"nothing is deployed"*) ok dispatcher_refuses_an_undeployed_env ;; *) fail dispatcher_refuses_an_undeployed_env "$out" ;; esac

new_root
echo '{}' >"$R/dev/config/gateway.json"
install dev abc >/dev/null && fail failed_check_changes_nothing "passed" || {
    [ -f "$R/dev/release/marker" ] && grep -qx 'RELEASE=old' "$R/dev/.env" && ok failed_check_changes_nothing || fail failed_check_changes_nothing "changed"
}

new_root
rm "$R/incoming/x/stack/core/grants.sql"
install dev abc >/dev/null && fail incomplete_upload_refused "passed" || {
    [ -f "$R/dev/release/marker" ] && ok incomplete_upload_refused || fail incomplete_upload_refused "changed"
}

new_root
out="$(install live abc)" && fail new_environment_asks_for_init "passed" || {
    case "$out" in *init.sh*) ok new_environment_asks_for_init ;; *) fail new_environment_asks_for_init "$out" ;; esac
}

# --- projects with incomplete settings ---
new_root
out="$(install dev abc)"
case "$out" in *"project 'mock' was NOT started"*mock-api.json*) ok incomplete_project_is_reported ;; *) fail incomplete_project_is_reported "$out" ;; esac
up="$(grep ' up -d' "$DOCKER_LOG" | grep -v proxy)"
case "$up" in *mock/compose.yml*) fail incomplete_project_not_started "$up" ;; *) ok incomplete_project_not_started ;; esac
case "$(grep ' pull' "$DOCKER_LOG")" in *mock/compose.yml*) ok its_images_are_still_pulled ;; *) fail its_images_are_still_pulled "not pulled" ;; esac

ctl() { bash "$R/scripts/ctl.sh" "$@" 2>&1; }
ctl config-list dev | grep -qx 'mock|mock-api|missing|missing file' && ok config_list_shows_stopped_projects || fail config_list_shows_stopped_projects "$(ctl config-list dev)"
ctl config-template dev mock-api | grep -q PlatformAuth && ok template_can_be_read || fail template_can_be_read "no template"
echo '{"A":"@X@"}' | ctl config-write dev mock-api >/dev/null && fail placeholders_are_refused "written" || ok placeholders_are_refused
if out="$(sed 's/@[A-Z_]*@/x/g' "$R/dev/release/stack/mock/templates/mock-api.json" | ctl config-write dev mock-api)"; then
    ok missing_config_can_be_created
else
    fail missing_config_can_be_created "$out"
fi
: >"$DOCKER_LOG"
ctl up dev >/dev/null
case "$(grep ' up -d' "$DOCKER_LOG")" in *mock/compose.yml*) ok completed_project_starts ;; *) fail completed_project_starts "$(cat "$DOCKER_LOG")" ;; esac

# --- database passwords ---
: >"$DOCKER_LOG"
ctl up dev >/dev/null
grep -q 'exec -i dev-postgres psql' "$DOCKER_LOG" && ok admin_password_is_applied || fail admin_password_is_applied "$(cat "$DOCKER_LOG")"
grep -q pwADMIN "$DOCKER_LOG" && fail password_not_on_the_command_line "found" || ok password_not_on_the_command_line
sed -i 's/^PG_CORE_PASSWORD=.*/PG_CORE_PASSWORD=a;b/' "$R/dev/.env"
: >"$DOCKER_LOG"
out="$(ctl up dev)" && fail bad_password_refused "accepted" || {
    case "$out" in *PG_CORE_PASSWORD*) ! grep -q ' up -d' "$DOCKER_LOG" && ok bad_password_refused || fail bad_password_refused "started anyway" ;; *) fail bad_password_refused "$out" ;; esac
}
sed -i 's/^PG_CORE_PASSWORD=.*/PG_CORE_PASSWORD=pwCORE/' "$R/dev/.env"

# --- restarts ---
: >"$DOCKER_LOG"
ctl recreate-project dev nothing >/dev/null && fail unknown_project_refused "accepted" || ok unknown_project_refused

new_root
echo 'IMAGE_TAG_CORE=x; rm -rf /' >"$R/incoming/x/tags.env"
install dev abc >/dev/null && fail bad_tags_refused "passed" || ok bad_tags_refused

# --- tags.sh: only the changed project gets a new tag ---
if command -v git >/dev/null; then
    G="$TMP/repo"; mkdir -p "$G"/{deploy,core/deploy,core/docs,mock/deploy,common}
    cp "$DEPLOY/tags.sh" "$G/deploy/"
    for f in core/deploy/compose.yml core/app.cs mock/deploy/compose.yml mock/app.cs common/lib.cs; do echo 1 >"$G/$f"; done
    commit() { git -C "$G" add -A && git -C "$G" -c user.name=t -c user.email=t@example.com commit -qm x; }
    tags() { bash "$G/deploy/tags.sh" | tr '\n' ' '; }
    git -C "$G" init -q; commit; before="$(tags)"
    echo 2 >"$G/core/docs/a.md"; echo 2 >"$G/core/deploy/compose.yml"; commit
    [ "$(tags)" = "$before" ] && ok docs_and_compose_keep_the_tags || fail docs_and_compose_keep_the_tags "$(tags)"
    echo 2 >"$G/mock/app.cs"; commit; after="$(tags)"
    [ "${after%% *}" = "${before%% *}" ] && [ "$after" != "$before" ] && ok only_the_changed_project_gets_a_new_tag || fail only_the_changed_project_gets_a_new_tag "$before -> $after"
    echo 2 >"$G/common/lib.cs"; commit
    [ "$(tags | cut -d' ' -f1)" != "${before%% *}" ] && ok common_code_changes_every_tag || fail common_code_changes_every_tag "$(tags)"
fi

[ "$failures" = 0 ] || { echo "$failures failed"; exit 1; }
echo "all passed"

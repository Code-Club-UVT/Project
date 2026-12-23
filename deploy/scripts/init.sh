#!/usr/bin/env bash
# Prepares an environment once: .env, and config/*.json with generated passwords and keys, data and backups
# folders. Never overwrites what exists: delete a file to have it created again (core's four config files share keys,
# so delete all four together).
#   bash dev/release/scripts/init.sh dev                  .env (with the database passwords) and the config of core
#   bash dev/release/scripts/init.sh dev <project>        the config of another project, from its templates
#   SMTP_USERNAME=... SMTP_PASSWORD=... ADMIN_EMAIL=... bash live/release/scripts/init.sh live
# Without SMTP_PASSWORD email is disabled; outside dev the email API then refuses to start.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
[ "$TARGET" != proxy ] || die "the proxy needs no init"
PROJECT="${2:-core}"

DOMAIN_URL="https://codeclub.info.uvt.ro"
# Where the environment lives below the domain (live is at the root) and how its harness exposes the gateway.
case "$TARGET" in
    live) PUBLIC_PATH=""; BASE_PATH="/"; API_MODE=restricted; ASPNET=Production ;;
    dev) PUBLIC_PATH="/dev"; BASE_PATH="/dev/"; API_MODE=open; ASPNET=Development ;;
    test) PUBLIC_PATH="/test"; BASE_PATH="/test/"; API_MODE=restricted; ASPNET=Production ;;
esac

STACK="$(cd "$(dirname "${BASH_SOURCE[0]}")/../stack" && pwd)"
[ -f "$STACK/$PROJECT/compose.yml" ] || die "there is no project '$PROJECT' in this release"
TEMPLATES="$STACK/$PROJECT/templates"
if [ "$PROJECT" != core ]; then
    [ -f "$TARGET_DIR/.env" ] || die "set up core first: init.sh $TARGET"
    [ -d "$TEMPLATES" ] || die "'$PROJECT' has no settings"
fi
mkdir -p "$TARGET_DIR"
cd "$TARGET_DIR"
mkdir -p config data backups
chmod 700 config

if [ ! -f .env ]; then
    cat >.env <<ENV
ENV_NAME=$TARGET
# Development turns on the .NET development behaviour (looser startup checks, OpenAPI). Only dev uses it.
ASPNETCORE_ENVIRONMENT=$ASPNET
# Where the images live. Every deployment adds RELEASE and one IMAGE_TAG_<PROJECT> per project.
REGISTRY=ghcr.io/code-club-uvt/project
HARNESS_BASE_PATH=$BASE_PATH
HARNESS_API_MODE=$API_MODE
ENV
    echo "created .env"
fi

rand() { openssl rand -hex 24; }

for name in ADMIN IDENTITY CORE EMAIL GATEWAY; do
    if ! grep -q "^PG_${name}_PASSWORD=" .env; then
        echo "PG_${name}_PASSWORD=$(rand)" >>.env
        echo "added PG_${name}_PASSWORD to .env"
    fi
done
chmod 600 .env

# A project other than core: render each template that has no config yet.
if [ "$PROJECT" != core ]; then
    TEMPLATES="$TEMPLATES" ENV_NAME="$TARGET" PUBLIC_URL="$DOMAIN_URL" PUBLIC_PATH="$PUBLIC_PATH" python3 - <<'PY'
import glob, json, os, re
env = os.environ
for template in sorted(glob.glob(os.path.join(env["TEMPLATES"], "*.json"))):
    name = os.path.basename(template)
    if os.path.exists("config/" + name):
        print("config/" + name, "exists, left alone")
        continue
    text = open(template).read()
    for key in ("ENV_NAME", "PUBLIC_URL", "PUBLIC_PATH"):
        text = text.replace("@" + key + "@", json.dumps(env[key])[1:-1])
    with open("config/" + name, "w") as f:
        f.write(text)
    os.chmod("config/" + name, 0o644)
    left = sorted(set(re.findall(r"@[A-Z_]+@", text)))
    print("created config/" + name + (" - fill in " + ", ".join(left) if left else ""))
PY
    echo "Then start it: bash ~/codeclub-uvt/scripts/ctl.sh up $TARGET"
    exit 0
fi

# config/*.json from the templates (rendered in Python so every value is JSON-escaped).
TEMPLATES="$TEMPLATES" PUBLIC_URL="$DOMAIN_URL" PUBLIC_PATH="$PUBLIC_PATH" \
SMTP_USERNAME="${SMTP_USERNAME:-}" SMTP_PASSWORD="${SMTP_PASSWORD:-}" ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.com}" \
python3 - <<'PY'
import json, os, secrets, subprocess

env = os.environ
def rand(): return secrets.token_hex(24)

names = ["identity-api.json", "core-api.json", "email-api.json", "gateway.json"]
existing = [n for n in names if os.path.exists("config/" + n)]
if existing:
    print("config files exist, left alone:", ", ".join(existing))
    raise SystemExit(0)

smtp_pw = env["SMTP_PASSWORD"]
if smtp_pw and not env["SMTP_USERNAME"]:
    raise SystemExit("SMTP_PASSWORD is set: set SMTP_USERNAME too")

pem = subprocess.run(["openssl", "genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:P-256"],
                     check=True, capture_output=True, text=True).stdout
values = {
    "PUBLIC_URL": env["PUBLIC_URL"],
    "PUBLIC_PATH": env["PUBLIC_PATH"],
    "JWT_PEM": pem,
    "KEY_GATEWAY_IDENTITY": rand() + rand(),
    "KEY_IDENTITY_CORE": rand() + rand(),
    "KEY_IDENTITY_EMAIL": rand() + rand(),
    "ADMIN_EMAIL": env["ADMIN_EMAIL"],
    "ADMIN_PW": rand(),
    "SMTP_USERNAME": env["SMTP_USERNAME"],
    "SMTP_PW": smtp_pw or "CHANGE-ME-smtp-password",
}

for name in names:
    text = open(os.path.join(env["TEMPLATES"], name)).read()
    text = text.replace("@SMTP_ENABLED@", "true" if smtp_pw else "false")
    for key, value in values.items():
        text = text.replace("@" + key + "@", json.dumps(value)[1:-1])
    json.loads(text)  # fail before writing anything broken
    with open("config/" + name, "w") as f:
        f.write(text)
    os.chmod("config/" + name, 0o644)
    print("created config/" + name)
PY

echo "Done. The first admin's password is in $TARGET_DIR/config/identity-api.json (Seed.Admin.Password)."

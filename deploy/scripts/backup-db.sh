#!/usr/bin/env bash
# Dumps the database of an environment into <env>/backups/<database>-<timestamp>.sql.gz and keeps the newest 14.
#   scripts/backup-db.sh live
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

check_target "${1:-}"
[ "$TARGET" != proxy ] || die "the proxy has no database"

mkdir -p "$TARGET_DIR/backups"
file="$TARGET_DIR/backups/platform-$(date +%Y%m%d-%H%M%S).sql.gz"
"${DOCKER[@]}" exec "$TARGET-postgres" pg_dump -U postgres -d platform | gzip >"$file"
echo "wrote $file"

# shellcheck disable=SC2012
ls -1t "$TARGET_DIR"/backups/platform-*.sql.gz | tail -n +15 | xargs -r rm --

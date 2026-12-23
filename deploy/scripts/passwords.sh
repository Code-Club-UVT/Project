# shellcheck shell=bash
# The database passwords live in the environment's .env (PG_*_PASSWORD). Sourced by lib.sh and local-deploy/ctl.sh.
# Uses the DOCKER array of the caller.

# pg_password <envfile> <NAME>: the value of PG_<NAME>_PASSWORD.
pg_password() { sed -n "s/^PG_$2_PASSWORD=//p" "$1" | tail -n 1 | tr -d '\r'; }

# check_passwords <envfile>: letters and digits only, anything else would break a connection string. Never prints a value.
check_passwords() {
    local name value
    for name in ADMIN IDENTITY CORE EMAIL GATEWAY; do
        value="$(pg_password "$1" "$name")"
        [[ "$value" =~ ^[A-Za-z0-9]+$ ]] || die "PG_${name}_PASSWORD in $1 must be set, with letters and digits only"
    done
}

# set_admin_password <envfile> <postgres container>: PostgreSQL reads POSTGRES_PASSWORD only when the database is created,
# so a changed PG_ADMIN_PASSWORD is applied here, over the container's local socket. The value goes in on stdin.
set_admin_password() {
    printf "ALTER USER postgres PASSWORD '%s';\n" "$(pg_password "$1" ADMIN)" |
        "${DOCKER[@]}" exec -i "$2" psql -q -U postgres -d postgres -v ON_ERROR_STOP=1 >/dev/null
}

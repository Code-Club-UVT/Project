#!/bin/sh
# Runs inside a <service>-migrate image. Applies that service's pending EF migrations (its own schema) as the database owner.
set -eu
exec ./efbundle --connection "Host=postgres;Port=5432;Database=platform;Username=postgres;Password=$PG_ADMIN_PASSWORD"

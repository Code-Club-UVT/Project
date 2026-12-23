# CLAUDE.md

Instructions for `deploy/`. The root [CLAUDE.md](../CLAUDE.md) also applies.

## Overview

The server scripts, install step and their tests. The compose files and config templates of each project are in its own `<project>/deploy/` folder, used by the `dev`, `test` and `live` servers and on a developer's PC. Read [docs/implementation.md](docs/implementation.md) first.

## Rules

- The repository is public: no password, key, address or database allow-list here. Settings and secrets live only on the server.
- Deployment never writes `.env`, `config/`, `data/`, `backups/` or `proxy/`. A failed check changes nothing.
- A new required setting goes into its template in `<project>/deploy/templates/`, so the deployment can tell which configs miss it.
- A change to a compose file also reaches local runs: check `local-deploy/ctl.sh up`.
- Test: `bash deploy/tests/run.sh` (needs `jq`; CI runs it with `shellcheck`).

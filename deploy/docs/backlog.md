# Backlog

- First deployment of each environment: run the workflow, `init.sh`, run it again. None is set up on the server now.
- `scripts/ctl.sh` needs `jq` for `config-check` and the deployment check.
- Schedule `backup-db.sh live` and copy the dumps off the server, together with `live/config` (it holds the signing key).
- Remove `mock-api` and `mock-web` from `test` once a real project runs there.
- 141 unused Docker volumes (9 GB) are still on the server; some belong to projects that may not be the club's.
- A project with a database of its own needs roles and migrations; `core/deploy` only covers core's.
- Check on the first run that the `::warning::` of a skipped project shows on the workflow run.
- The workflow skips a build when the tag exists; check on the first runs that `docker manifest inspect` finds it.

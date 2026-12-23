# Changelog

## 2026-12-23

- The server setup moved into the repository (`deploy/`), with per-environment releases and a config check before a deployment changes anything.
- Environments renamed: `preprod` to `test`, `prod` to `live`.
- Local runs use the same compose files and config templates (`local-deploy/compose.local.yml` on top).
- Server: the old environments, stack folders, scripts, old project folders and unused images were deleted; the proxy now routes `/dev/`, `/test/` and `/`.
- Verified: `tests/run.sh` on the server, a trial `init.sh` and `docker compose config` of the three environments in a temporary folder, a local run with login. Not yet run: the workflow and a real deployment.
- Compose files and templates moved to each project's `deploy/` folder; `core` is always started, other projects only with complete settings. The workflow reads its build list from the compose files. `HARNESS_MOCK_SLUG` and the `mock` compose profile are gone. The server console lists and edits every project's config.
- Verified: `tests/run.sh` (21 passed), `images.sh`, `init.sh` and `docker compose config` of the three environments on the server in a temporary folder; local run with login; the console's local config list.
- Each project has its own image tag from its source, so a deployment restarts only what changed. New `recreate-project` action; `recreate` no longer forces the database or migration jobs.
- Verified: `tests/run.sh` (27 passed) and `images.sh` on the server in a temporary folder; locally, a changed mock tag replaced only the mock containers and the grants job. The GitHub workflow has not run.
- The database passwords moved from `secrets/` files and the config templates into `.env`; `scripts/passwords.sh` checks them and applies a changed admin password.
- Verified: `tests/run.sh` and a trial setup of the three environments on the server in a temporary folder; locally, changing the core and admin passwords and restarting core left every service healthy.
- First dev deployment from `deployment-restructure` succeeded (all services healthy, admin login). The image build jobs now stop after 15 minutes: a cache upload hung once.

# local-deploy

The whole platform on your own machine, built from the source in this repository: PostgreSQL, identity-api, core-api, email-api, the gateway, mock-api, mock-web and the harness (front end). It uses the same compose files and config templates as the servers (`<project>/deploy/`), so what works here works on dev. Real email is sent through your SMTP account.

## What you need

- Docker (Docker Desktop on Windows or macOS) with Compose v2
- Node 20 or later (only for `init.mjs`)
- About 6 GB of free disk and a few minutes for the first build (five .NET images and the front end)

## First time

Run everything from this folder (`local-deploy/`).

```bash
node init.mjs
./ctl.sh up
```

PowerShell: `.\ctl.ps1 up`. `init.mjs` creates `.env` (with the database passwords) and `config/*.json` (both gitignored) from the server's templates, with random passwords and keys, and asks for the SMTP account the emails are sent with. Leave it empty to only write emails to the `email-api` log; change it later with `node init.mjs --smtp` and `./ctl.sh recreate email-api`.

The first `up` builds the images, runs the three database migrations and the grants, and starts the services. Check with `./ctl.sh health`. `up` only builds images that are missing: after pulling or changing code, run `./ctl.sh rebuild <service>`.

## Use it

| What | Where |
|------|-------|
| The harness (front end) | http://localhost:8080 |
| The API, for Postman or curl | http://localhost:8080/api/... (for example `POST /api/identity/auth/login`) |
| The gateway's health | http://localhost:8080/health |
| PostgreSQL | `127.0.0.1:5432`, user `postgres`, database `platform`, password `PG_ADMIN_PASSWORD` in `.env` |

Nothing is published except those two ports, and both only on `127.0.0.1` (your machine). Change the ports with `LOCAL_HTTP_PORT` and `LOCAL_PG_PORT` in `.env`.

**Log in as the admin**: username `admin`, password `Seed.Admin.Password` in `config/identity-api.json`. The admin has the `Admin` role on the `core` project. After login you see the workspace (header, apps menu, tabs).

**Register a new account**: use the register page. An email with a confirmation link (`http://localhost:8080/confirm-email?token=...`) is sent to the address; opening it confirms the account. If you chose not to send real email, the same link is in the log: `./ctl.sh logs email-api`.

**The mock project** shows up in the apps menu only after an admin creates a project with slug `mock`, backend URL `http://mock-api:8080/api`, health URL `http://mock-api:8080/health` and, for the iframe tab, frontend URL `http://mock-web:8080/`, and adds a member or default role (there are no admin screens yet, so this is done with the API). See `mock/api/docs` and `mock/web/docs`. The harness then shows a `Mock` app for members; `/apps/<slug>/` is served by the gateway.

## Work on the front end with hot reload

Keep the stack running, then in `core/harness-web/`:

```bash
npm ci
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to http://localhost:8080 (see `core/harness-web/.env.example`).

## Everyday commands: `ctl`

`ctl.sh` (PowerShell: `ctl.ps1`, which runs it with Git Bash) has the same verbs as `scripts/ctl.sh` on the server and the same compose files, so the commands are the same everywhere. Run it from any folder:

```bash
local-deploy/ctl.sh status                 # containers with state and health
local-deploy/ctl.sh health                 # ok / BAD per service, exit code 1 if anything is wrong
local-deploy/ctl.sh up                     # start everything (or: up core-api) and wait until healthy
local-deploy/ctl.sh restart gateway        # docker restart, same container
local-deploy/ctl.sh recreate gateway       # recreate after editing .env, config/*.json or a compose file
local-deploy/ctl.sh rebuild core-api       # rebuild the image from the source and recreate it (after a code change)
local-deploy/ctl.sh logs gateway -f --tail 50 --since 10m
local-deploy/ctl.sh psql                   # database shell
local-deploy/ctl.sh sh core-api            # shell in a container
local-deploy/ctl.sh down                   # stop and remove (the database stays); down core-api for one service
local-deploy/ctl.sh reset                  # DELETE the database and start from scratch (asks first)
```

Use `ctl` and not plain `docker compose`: it passes the compose files. After `node init.mjs --force`, run `./ctl.sh reset` too, as the database roles keep the old passwords otherwise.

## Differences from the server

They are in `compose.local.yml` (network, database volume, ports), each project's `deploy/compose.local.yml` (build from source) and `init.mjs`:

- Images are built from your source; the database is in a named volume and published on `127.0.0.1`.
- The network is `uvt-local`, created by compose.
- Services run in `Development` mode. The refresh cookie is not `Secure` (plain HTTP).
- The harness runs in `open` mode, like dev.

## Troubleshooting

| Symptom | What to do |
|---------|------------|
| `run 'node init.mjs' first` | the settings are missing: run `node init.mjs` |
| `./ctl.sh status` shows a service restarting | `./ctl.sh logs <service>` |
| A migration job fails | `./ctl.sh logs migrate-core` (or `migrate-identity`, `migrate-email`, `db-setup`) |
| Port 8080 or 5432 is in use | set `LOCAL_HTTP_PORT` or `LOCAL_PG_PORT` in `.env` and run `./ctl.sh up` |
| "Pool overlaps" for the network `uvt-local` | `docker network rm uvt-local` (or change the subnet in `compose.local.yml`) |
| Login says the email is not confirmed | confirm it as described above |
| No email arrives | check the SMTP settings with `node init.mjs --smtp`; `./ctl.sh logs email-api` shows the send errors |

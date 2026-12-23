# Implementation

## Image tags

`tags.sh` gives each project one tag, `src-<hash>`, from the committed files its images are built from: its folder and `common/`, without docs and without `deploy/` except `compose.local.yml`. Compose files use `${IMAGE_TAG_<PROJECT>}` (a new project names its variable the same way). `pack.sh` puts the tags in `tags.env`; `install.sh` checks them and `deploy.sh` writes them to the environment's `.env` with `RELEASE` (the commit or release name). A deployment therefore recreates only the containers whose image, settings or compose definition changed. The `db-setup` grants job re-runs on every deployment.

The workflow builds an image only if its tag is not in the registry. To pick up base image updates, run it by hand with **rebuild** ticked.

## Restarts

`ctl.sh recreate <env> [service]` and `ctl.sh recreate-project <env> <project>` recreate app containers so they read their config and `.env` again. They never force the database or the one-shot jobs; Compose may run the jobs again, and they apply only new migrations.

## Projects

One compose project per environment, made of one folder per project:

```
<project>/deploy/
  compose.yml           what runs on the server ("core" is the platform itself)
  compose.local.yml     how to build the images; read by local-deploy/ctl.sh and by the workflow
  templates/<service>.json   only for services with settings; names are unique across projects
```

A new project is a new folder like this: the workflow, the server scripts and the local run find it. A project other than core starts only when every setting of its templates is in the environment's config; otherwise it is left out (an older version of it is removed), the others deploy, and the run shows a warning. A project without templates starts everywhere. Create its config with `release/scripts/init.sh <env> <project>` or from the server console, then `ctl.sh up <env>`.

## Server layout (`/home/ubuntu/codeclub-uvt`)

```
proxy/                  Caddy: compose file, Caddyfile, certificates. Only on the server. Never delete proxy/data.
scripts/ctl.sh          dispatcher, installed by each deployment (from scripts/dispatch.sh)
<env>/release/          stack/<project>/ and scripts/ of the running version      (written by deployments)
<env>/release.prev/     the version before
<env>/.env, config/, data/, backups/                          (never written by deployments)
```

`<env>` is `dev`, `test` or `live`, each with its own Docker network (`uvt-<env>`) and containers named `<env>-<service>`. URLs: `https://codeclub.info.uvt.ro/dev/`, `/test/`, and `/` for live. The only published ports are Caddy's (80, 443). No database port is published: use `ctl.sh psql <env>`.

## Deploying

`.github/workflows/deploy.yml`: a push to `main` deploys `test`, a published GitHub Release `live`, a manual run on another branch `dev`. It builds the images listed by `images.sh`, gathers the files with `pack.sh`, uploads them to `incoming/<env>-<tag>/` and runs `install.sh <env> <tag>`, which:

1. checks that the upload is complete;
2. checks that every setting of core's templates exists in `<env>/config` (`check-config.sh`) and that the new compose files are valid; if not, it names what is missing and stops;
3. moves `release` to `release.prev`, installs the new one and `scripts/ctl.sh`;
4. runs `deploy.sh`, which records `IMAGE_TAG` in `.env`, pulls and starts.

Each run also uses the GitHub environment of the same name; protection rules (for example a required reviewer) are set in the repository settings.

## Setting up an environment (once)

Run the workflow: it installs the files and stops with "not set up yet". Then on the server:

```bash
cd ~/codeclub-uvt
SMTP_USERNAME=... SMTP_PASSWORD=... ADMIN_EMAIL=... bash test/release/scripts/init.sh test
```

and run the workflow again. Without `SMTP_PASSWORD` email is off, which only `dev` accepts. Projects other than core are set up one by one: `init.sh <env> <project>`.

## Operating

`bash scripts/ctl.sh <action> <env> [service]`; the actions are listed at the top of `scripts/ctl.sh` in this folder (`config-list` shows every project's config and what it misses). After editing `config/*.json` or `.env`: `ctl.sh recreate <env> [service]`. Database backup: `bash <env>/release/scripts/backup-db.sh <env>` (keeps 14; no schedule yet).

Rollback: run the workflow of the older commit again. Database migrations are not undone.

## Configuration

Each .NET service reads `<env>/config/<service>.json`, mounted as `appsettings.<ASPNETCORE_ENVIRONMENT>.json`. `dev` runs as `Development`, the others as `Production`. One database, `platform`, with a schema per service; the roles are in `core/deploy/grants.sql` and their passwords in `<env>/.env`.

## Database passwords

`PG_ADMIN_PASSWORD`, `PG_IDENTITY_PASSWORD`, `PG_CORE_PASSWORD`, `PG_EMAIL_PASSWORD` and `PG_GATEWAY_PASSWORD` in `<env>/.env` (letters and digits only; `init.sh` generates them). Compose passes them to PostgreSQL and the jobs, and builds each app's `ConnectionStrings__PostgresConnection`, which overrides anything in its config file. After changing one, recreate the whole core project (`ctl.sh recreate-project <env> core`): the grants job sets the role passwords, and `scripts/passwords.sh` sets the admin password before anything starts. Changing the admin password recreates the database container.

# CLAUDE.md

This is the root instruction file. Read it at the start of every session.

## Required steps

1. Read this file first.
2. Before working on anything inside a project directory, read that project's own `CLAUDE.md` and follow it. Project files add to this one; if they conflict, the project file wins for work inside that project.
3. If you work across several projects, read each project's `CLAUDE.md` before touching it.

## Working rules

- Do not commit anything unless explicitly asked to. Just update the files.
- Before any implementation, write a detailed plan for it and ask for approval. Do not start implementing until the plan is approved. The plan covers what will change, which files are added or modified, new dependencies, and open questions. Give it in the chat. If it is too long to read comfortably there, put it in a temporary markdown file in the session scratchpad (outside the repo) and point to it.
- After each implementation, report the changes made in the chat: the most important files and what each one does. If the report is too long, use a temporary markdown file in the session scratchpad and point to it.
- Never save plans or change reports inside the repo.
- Delete any temporary plan or report file once the implementation or its review is done.
- Every code project keeps a `docs/` folder inside its own directory (for example `core/core-api/docs/`) with markdown files for the current implementation, what has been done, pending decisions, and things to look at in the future. Update it at the end of each step.

## Projects

| Directory | What it is | Instructions |
|-----------|------------|--------------|
| `licenta-victor/` | Thesis (LaTeX) | [licenta-victor/CLAUDE.md](licenta-victor/CLAUDE.md) |
| `core/identity-api/` | Accounts, login, edge/refresh/project tokens, JWKS | [core/identity-api/CLAUDE.md](core/identity-api/CLAUDE.md) |
| `core/core-api/` | Profiles, projects, project roles, members, default roles | [core/core-api/CLAUDE.md](core/core-api/CLAUDE.md) |
| `core/email-api/` | Templated email (internal only) | [core/email-api/CLAUDE.md](core/email-api/CLAUDE.md) |
| `core/gateway/` | The single entry point (YARP): routing, access check, token swap | [core/gateway/CLAUDE.md](core/gateway/CLAUDE.md) |
| `common/platform-kit/` | Shared library: token validation, request context, results/ProblemDetails, internal-key auth | [common/platform-kit/CLAUDE.md](common/platform-kit/CLAUDE.md) |
| `mock/api/` | Throw-away project API for end-to-end tests | [mock/api/CLAUDE.md](mock/api/CLAUDE.md) |
| `core/harness-web/` | React front end (landing, account pages, workspace with apps menu and tabs) and the nginx that is each environment's public door to the gateway | [core/harness-web/CLAUDE.md](core/harness-web/CLAUDE.md) |
| `common/platform-kit-web/` | Shared front-end library: the bridge between the harness and the apps in its iframes | [common/platform-kit-web/CLAUDE.md](common/platform-kit-web/CLAUDE.md) |
| `mock/web/` | Throw-away project frontend (iframe app) for end-to-end tests | [mock/web/CLAUDE.md](mock/web/CLAUDE.md) |
| `deploy/` | Server scripts and install step; compose files and templates are in each project's `deploy/` folder | [deploy/CLAUDE.md](deploy/CLAUDE.md) |

Layout: `core/` holds the platform itself (the services, the gateway and the harness), `common/` the shared libraries every project uses, and each app has its own top-level folder with its API and frontend inside (`mock/api`, `mock/web`). When a new project directory is added to this repo, put it in the folder that matches (a new app gets its own top-level folder), give it its own `CLAUDE.md` and a `docs/` folder, and add a row to the table above.

How they fit together: the browser talks only to the gateway (`/api/<slug>/...`), through the harness container's nginx, which is the only thing Caddy exposes per environment (the gateway has no public route). Identity is the one signer of tokens; every other API validates project tokens with platform-kit. Each service owns one schema of the single PostgreSQL database `platform` (`identity`, `core`, `email`); only the owner writes, and the gateway and identity read the few tables they need. Identity tells core and email what happened through an outbox (internal HTTP with `X-Internal-Key`, retried).

## Repo-wide notes

- `visual-identity/` (repo root) holds the Code Club brand rules (logo, colors, typography, tone, applications). Read it before any UI or design work and follow it as-is.
- There is no root `docs/` folder (the old one was removed). Project `docs/` folders (such as `core/core-api/docs/`) are tracked. The `/docs` entry in `.gitignore` is kept so a root `docs/` is never committed by accident.
- LaTeX build artifacts (`.aux`, `.log`, `.bbl`, etc.) are gitignored. Do not commit them.
- Tests: every .NET project has a `*.Tests` project next to its code (`dotnet test <Name>.Tests` from the project folder) and the web projects run `npm run ci`. `.github/workflows/ci.yml` runs them all on pull requests and `deploy.yml` calls it first, so a failing test blocks every deployment. Write or update tests with each change.
- Deployment: the environments are `dev`, `test` and `live`. Each project's compose files and config templates are in its `deploy/` folder (`core/deploy/`, `mock/deploy/`), the scripts in `deploy/`; settings, secrets, data and Caddy exist only on the server. `.github/workflows/deploy.yml` sends push to main to test, a published GitHub Release to live, and any other branch started by hand to dev (images are tagged with the commit sha, plus `latest` on main, or with the release tag). See `deploy/docs/implementation.md`. Do not run deploy commands against the server unless asked.
- Local run: `local-deploy/` builds and runs the whole platform with Docker Compose (harness at http://localhost:8080). Its README explains it; it uses the same files. `local-deploy/.env` and `config/` are gitignored.
- Server access: `ssh CodeClubUVT` (alias in the local `~/.ssh/config`: HostName `194.102.62.209`, User `ubuntu`, key-based). The setup is in `~/codeclub-uvt` (`dev/`, `test/`, `live/`, `proxy/`, `scripts/`). Read-only commands (reading files, `docker ps`, logs) are fine; ask before changing anything there (files, containers, databases, deploys).

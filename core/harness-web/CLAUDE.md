# CLAUDE.md

Instructions for `core/harness-web/`. The root [CLAUDE.md](../../CLAUDE.md) also applies.

## Overview

The harness: a React single-page app that stands for the platform's front end. A visitor sees a landing page and the account pages (login, register, forgot and reset password, and the pages opened from the emails); everything else needs a login. After login it shows a header with an apps menu (the projects the user belongs to that have a frontend), a tab bar (Home plus one tab per open app; the open tabs are saved per user and come back after the next login) and the page below; each project's frontend runs in an iframe (`/apps/<slug>/`, served by the gateway) and makes its API calls through the harness (bridge in `../../common/platform-kit-web`). The look follows the Code Club brand in `../../visual-identity/`. It talks only to the gateway, through `/api` and `/apps` on its own origin. In every environment the container also holds the nginx that forwards `/api` to the gateway on the private network.

Read [docs/implementation.md](docs/implementation.md) first, and [../identity-api/docs/auth-design.md](../identity-api/docs/auth-design.md) for the token design the app follows.

## Commands

Run from `core/harness-web/`:

- Install: `npm ci`
- Dev server: `npm run dev` (http://localhost:5173; `/api` is proxied to `VITE_PROXY_TARGET`, by default the stack of `../../local-deploy` on http://localhost:8080, put `VITE_PROXY_TARGET=https://codeclub.info.uvt.ro/dev` in the gitignored `.env.local` to use the dev server's API; see `.env.example`). The emails link to the deployed harness, so the confirm and reset pages are only fully testable on dev
- Check (Biome lint + format check, type check, unit tests): `npm run ci`; tests alone: `npm test`; fix formatting and safe lint issues: `npm run check`
- Build: `npm run build`
- Docker image (repo root as context, because of `platform-kit-web`): `docker build -f core/harness-web/Dockerfile -t harness .`

## Rules

- Stack: React, TypeScript, Tailwind v4, `@tanstack/react-query`, `react-router-dom` (history routing with clean URLs such as `/dev/app/<slug>/<path>`; the apps inside the iframes keep hash routing), `axios`, `i18next`, `lucide-react` (icons), `@fontsource-variable/lexend` (the font, self-hosted), tests with `vitest`, and `platform-kit-web` (file dependency). Biome is the only linter and formatter (no ESLint, no Prettier). Ask before adding dependencies.
- Apps in iframes never get the token: they ask the harness (`src/apps/fetchApi.ts` uses the same `http` instance). Apps are first-party and same-origin; do not build features that assume untrusted apps. Tabs come from `GET /core/users/me/projects` and are only a convenience; access is enforced by the gateway.
- All API calls go through the `http` instance in `src/api/http.ts` (token, refresh on 401, retries). Never call `fetch` or a bare `axios` for the API. Only the refresh call uses the bare instance.
- The access token stays in memory (`src/auth/tokenStore.ts`). Never put tokens in localStorage, sessionStorage, cookies written by JS, or URLs.
- Follow the brand rules in `../../visual-identity/` and build UI from the components in `src/ui/` and the tokens in `src/index.css` (no raw hex colours in components; show new components on `/styleguide`). The logo is a placeholder in `src/ui/Logo.tsx`: never redraw it.
- No inline scripts or styles (so no `style` attributes: use classes) and no third-party origins: the Content-Security-Policy in `nginx/security-headers.conf` forbids them. Keep `theme-init.js` and `config.js` as external files.
- No environment-specific values in the build. Where the app lives and where the API is are read at runtime from `config.js`, which the container renders from environment variables (`nginx/entrypoint.sh`).
- User-visible text goes in both `src/i18n/locales/en.json` and `ro.json`.
- Keep `nginx/` and the Dockerfile in step with the `harness` service in `core/deploy/compose.yml`.

## Documentation

Keep `docs/` up to date at the end of every step (see [docs/README.md](docs/README.md)). Read it at the start of a session.

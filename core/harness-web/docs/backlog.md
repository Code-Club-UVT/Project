# Backlog and open points

## Next steps
- Live: nothing is deployed there yet. At its first release publish a GitHub Release and set it up as in `deploy/docs/implementation.md`; Caddy already routes the root to `live-harness`.
- Change password (a logged-in user) needs the profile frontend; the pages for the emailed links, forgot password and reset password are done.
- The official Code Club logo files (stacked and horizontal, green and white) must replace the placeholder in `src/ui/Logo.tsx`. The favicon is missing too.
- The profile frontend (edit name, picture, linked accounts). The avatar already has a place for a picture (`Avatar` `src`); the CSP only allows same-origin images, so it needs extending when pictures come.
- Home tab content: only a welcome message for now.
- The responsive layout was not reviewed on real phones and tablets yet.
- The apps drawer closes with Escape and focuses its close button but does not trap focus.
- Tabs are saved per user, not per device: two browsers overwrite each other's list (the last one to change tabs wins). Per-device lists or merging would need a device id.
- Admin screens to register projects and their URLs (today a core admin calls the API by hand).
- Tests of the frames, routing and `AppBridge` need a DOM test environment (jsdom); today they are checked end to end on dev. The shared library's own tests are not run by any image build (`npm test` in `platform-kit-web`).
- Tests for the interceptors (refresh sharing, retries): vitest is now available.

## Open decisions
- **Public registration** is open in every environment (identity). Decide whether live needs invitations or admin approval.
- **OpenAPI paths** are 404 in restricted mode until it is decided how the schemas are published (see platform-kit and gateway backlogs).
- **Third-party API access** (other servers calling the APIs): would need its own hostname for the gateway. Not needed while the harness is the only client.
- **Server hardening outside this change**: firewall (the README says it is off and Docker bypasses ufw), scheduled backups, SSH hardening, Dependabot or `npm audit`, base images pinned by digest.
- **Biome and Tailwind class order**: `useSortedClasses` is not enabled.
- **Several harness replicas or WebSockets/streaming** through the proxy: not tested.
- `nginx` access logs go to stdout with the default format; a structured format and the correlation id would help.

## Found while verifying the iframe tabs on dev
- A project deleted or removed from the user's list keeps its tab until the next refetch of `me/projects` (window focus); the frame stays until then.
- A new membership or role change takes up to 30 s to apply at the gateway (access cache, `Routing` settings), so a just-granted user may see 403 for a moment.
- Any path the gateway has no route for answers 401 to an anonymous caller (404 when authenticated), so a missing project and a missing frontend look alike from outside.
- The mock project on dev is registered (backend `mock-api`, frontend `mock-web`, roles `Admin` and `Viewer`, the dev admin is an `Admin`).

## Review findings not fixed yet (2026-11-09)
- **Apps can get the user's token**: an app in an iframe is same-origin, so it can call `/api/identity/auth/refresh` with the cookie and get an access token for every project the user belongs to. Fine for first-party apps; a XSS bug in any app is then an account takeover. If a less trusted or third-party app is ever added, serve apps from a separate origin.
- ~~No tests gate the deployment~~ Done: `.github/workflows/ci.yml` runs every test project and the web checks, on pull requests and before every deployment (`deploy.yml` calls it and waits). Still missing: tests of the frames, routing and `AppBridge` in a DOM (see above).
- Two saves of the tab list at the same moment (two browsers) can hit a duplicate key and fail with 500; the harness ignores a failed save. Rare, self-healing at the next change.

# Implementation

## What it is

A Vite + React 19 + TypeScript app styled with Tailwind v4 and the Code Club brand (see `visual-identity/` at the repo root), plus the nginx that serves it. One Docker image (`harness`) is used by every environment.

Who sees what (routes in `App.tsx`; the guards are `routes/PublicOnly.tsx` and `routes/RootLayout.tsx`):

| Path | Who | Page |
|------|-----|------|
| `/` | a visitor | the landing page (`pages/Landing.tsx`: what Code Club is, language and theme buttons, log in and register) |
| `/` | a logged-in user | the workspace with the Home tab (a welcome message for now) |
| `/login`, `/register`, `/register/check-email`, `/forgot-password` | visitors only (a logged-in user is sent on to `?next=` or `/`) | the account pages |
| `/confirm-email?token=`, `/reset-password?token=` | anyone; opened from the emails identity sends (`Frontend:ConfirmEmailPath`, `ResetPasswordPath`) | confirm the address, choose a new password; an invalid or used token shows "link expired" |
| `/app/<slug>/...` | logged-in users | the app in its tab; a visitor is sent to `/login?next=<path>` and brought back after logging in (`lib/safeNext.ts` only allows paths inside the app) |
| `/styleguide` | anyone | every UI building block in every state, for developers and reviewers (English only on purpose) |
| anything else | anyone | "page not found" |

The account pages call identity (`api/auth.ts`): register, login, logout, confirm-email, resend-confirmation, forgot-password, reset-password. Forms check the rules identity enforces first (`lib/rules.ts`: username 3 to 50 of `A-Za-z0-9_.-`, password at least 10 characters). A taken username or email shows under its field; other errors show as a red banner with a translated sentence (`api/useProblemMessage.ts`, by backend error code, then HTTP status; the server's own wording is never shown). After registering, the check-email page tells the user to open the activation link; "Resend" is rate limited by identity, so it counts down two minutes (`lib/countdown.ts`). Forgot password gives the same answer for every address.

The access token is kept in memory, the refresh token is the HttpOnly cookie, and log out revokes the refresh token and forgets the access token. If the session ends without the user asking (the refresh fails), a toast says so (`auth/SessionWatcher.tsx`).

Paths in the code are relative to `apiUrl` (for example `/identity/auth/login`), which is `<base path>api` deployed.

## Source layout (`src/`)

| Path | What |
|------|------|
| `config.ts` | Reads `window.__HARNESS_CONFIG__` (from `config.js`): `apiUrl`, `basePath` |
| `api/http.ts` | The axios instance and its interceptors; `refreshSession()` |
| `api/auth.ts` | Identity calls; `api/problem.ts` turns errors into `{ status, code, detail }`; `api/useProblemMessage.ts` turns them into a sentence |
| `auth/` | `tokenStore.ts` (in-memory session: `loading`, `authenticated`, `anonymous`), `useSession.ts`, `useAuth.ts` (react-query mutations), `AuthBootstrap.tsx` (silent refresh on start), `SessionWatcher.tsx` |
| `routes/` | `PublicOnly.tsx`, `RootLayout.tsx` (the guards) |
| `pages/` | Landing, Login, Register, CheckEmail, ForgotPassword, ResetPassword, ConfirmEmail, NotFound, Styleguide |
| `layout/` | `PublicLayout.tsx` (logo, language, theme, content), `HeaderControls.tsx` (language and theme buttons), `SplashScreen.tsx` |
| `workspace/` | What a logged-in user sees: `WorkspaceLayout.tsx` (header, tabs, content, and the providers for the bridge and the open tabs), `Header.tsx`, `ProfileMenu.tsx`, `AppsDrawer.tsx`, `TabBar.tsx`, `HomeTab.tsx`, `AppRoute.tsx` |
| `ui/` | The building blocks: Button (+ ButtonLink, IconButton), Field (+ PasswordField), Card, IconBubble, Avatar, RoleBadge, Logo (a placeholder: swap it for the official logo files), Spinner, Skeleton, Banner, Toast (`ToastProvider`, `useToast`) |
| `lib/` | Pure helpers: `safeNext.ts`, `rules.ts`, `countdown.ts`, `useCountdown.ts` |
| `theme/ThemeProvider.tsx` | light / dark / system, saved in localStorage (`harness.theme`), applied as the `dark` class on `<html>`; `resolved` and `toggle` for the theme button |
| `i18n/` | i18next, English and Romanian, saved in localStorage (`harness.lang`), browser language as the first guess |
| `index.css` | The brand tokens (see below) |

## Styling

Tailwind v4 with the brand as tokens in `src/index.css`: semantic colours (`bg`, `card`, `ink`, `ink-muted`, `line`, `accent`, `danger`, ...) that flip with the `dark` class, the fixed brand colours (`cc-green`, `cc-purple`, ...), radii, the hard "sticker" shadows (`shadow-hard`), and the type scale in Lexend (`text-display`, `text-h1`, `text-h2`, `text-body`, `text-small`, `text-label`, `text-caption`). Lexend is self-hosted (`@fontsource-variable/lexend`, the Latin-extended set covers the Romanian letters) because the CSP allows no third-party origins; there are no inline styles for the same reason, so only classes. Icons are `lucide-react`. Animations (spinner, skeleton shimmer, toast) use `motion-safe:` and stand still for people who prefer less motion. The design was drafted in Figma and is reviewed through `/styleguide` and the running app.

## Apps in iframes (`src/apps/`)

After login `useMyProjects` loads `GET /core/users/me/projects`. `visibleApps` keeps the projects with `hasFrontend` (not `core`/`identity`), sorted by name. They are the **apps menu**, a side drawer opened from the button at the top left of the header (`AppsDrawer`: icon, name and role of each app, a dot on the ones open in a tab; a click goes to `/app/<slug>`). The tab bar (`TabBar`) has the Home tab, which cannot be closed, and a tab with a close button for each open app.

- **URLs**: the harness uses history routing with clean paths, `<base path>app/<slug>/<path>` (for example `/dev/app/mock/about`), and `/` for home. `BrowserRouter` gets the base path as its basename (`routerBasename`); the nginx fallback to `index.html` makes a reload of a deep link work. The apps inside the iframes keep their hash routes; those never show in the address bar because the harness mirrors the app's path into its own URL. Old `#/app/...` links are not supported.
- **Open tabs** (`OpenTabsProvider`, pure helpers in `tabList.ts`): the list of open apps in order, each with its last path. After login the saved list is loaded (`GET /core/users/me/tabs`), filtered by the apps the user can open now, and restored. Opening an app (a menu click, a link or a deep link) adds its tab; closing removes it (and its frame) and goes home if it was the one shown. Every change is saved as the whole list (`PUT /core/users/me/tabs`) after 800 ms of quiet (`debouncedSaver`), at once when the page is hidden, and never right after a restore. The tabs are per user, not per device: the browser that saves last wins. The tabs API uses project ids; the URLs use slugs.
- **Icons** (`AppIcon`): the app's `icon.svg` at `<base path>apps/<slug>/icon.svg`, or a default icon in the harness when the app has none.
- **Frames** (`AppFrames`): one iframe per open tab, loaded the first time its tab is shown and kept mounted (hidden) afterwards, so the app keeps its state. Closing the tab removes the frame. Until the frame's `load` event a panel says "Opening <app>"; if it has not loaded after 20 seconds the panel says it did not load and offers to try again (an error page from the server also fires `load`, so only a hang is caught). `src` is `<base path>apps/<slug>/` (`appUrl`; the base path comes from `<base href>` through `config.basePath`: `/dev/`, `/test/`, `/`). The frame is registered with the host before `src` is set.
- **Bridge** (`AppBridge`): one `createAppHost` from `common/platform-kit-web/sdk`. `init` carries the user, the role (a UI hint), slug, language and theme. API calls from an app go through `fetchApi` (the shared `http` instance with the token, the single refresh and retries; `Authorization`, cookies and `X-User-*` set by the app are dropped, `Set-Cookie` is never returned). The app's path is mirrored in the address (`navigated` → `/app/<slug>/<path>`), and a tab link goes back to the last path. Events to every app: `theme` (from the `dark` class of `<html>`), `locale`, `logout` (sent before the frames are removed) and `role-changed` (`{slug, role}`, when a refetch shows another role).
- An unknown or inaccessible slug redirects to `/`; the `/api` calls stay protected by the gateway whatever the tabs show.
- nginx: `location /apps/` (`nginx/apps.conf`) forwards to the gateway (GET and HEAD, gzip) with `nginx/apps-headers.conf` (`frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`; the upstream's own are hidden). The harness page keeps `DENY`. Vite's dev proxy forwards `/apps` too.
- Tests (`npm test`; none were added for the redesign): `visibleApps`, `appUrl`/`appRoute`/`appIconUrl`/`routerBasename`, header filtering, the tab list helpers and the debounced saver. The frames, routing and bridge in a real browser are checked end to end on dev.

## The axios instance (`api/http.ts`)

- Adds `Authorization: Bearer <access token>` to every request.
- **401**: refreshes once (`POST /identity/auth/refresh`) and repeats the request with the new token. Calls that fail at the same time share one refresh promise: a second refresh with the cookie the first one just rotated would look like token theft to identity and revoke the family. If the refresh fails, the session is cleared (the page shows the logged-out state). The auth calls set `skipAuthRefresh`, so a wrong password is just a 401.
- **Transient failures**: network errors, timeouts, 429, 502, 503 and 504 are retried up to 3 times with exponential backoff and jitter (`Retry-After` is honoured, capped at 10 s). Only GET/HEAD/OPTIONS are retried, or a request that sets `retryable: true`. The auth calls (POST) are never retried.
- react-query itself does not retry (`retry: false`): retrying is decided here, where the method is known.

## Configuration at runtime

The build has no environment values. The container's entrypoint (`nginx/entrypoint.sh`) validates and renders them at start:

| Variable | Meaning | Default |
|----------|---------|---------|
| `HARNESS_BASE_PATH` | where the app lives: `/dev/`, `/test/`, `/` (live) | `/` |
| `HARNESS_API_URL` | where the browser finds `/api` | `<base path>api` (same origin) |
| `HARNESS_API_MODE` | `open` (dev) or `restricted` (test, live), see below | `restricted` |
| `HARNESS_GATEWAY_URL` | the gateway on the private network | `http://gateway:8080` |

It writes `/tmp/site/config.js` (the settings the app reads), sets `<base href>` in `index.html` (assets are relative, so one build works under any path) and chooses the nginx API config. Everything writable is in `/tmp`, so the container runs read-only.

For `npm run dev`, `public/config.js` holds local defaults (`apiUrl: "/api"`) and the Vite dev server proxies `/api` to `VITE_PROXY_TARGET` (default http://localhost:8080, the local stack in `local-deploy/`). To use the dev server instead, set `VITE_PROXY_TARGET=https://codeclub.info.uvt.ro/dev`; the proxy rewrites the refresh cookie's path and domain so it works on localhost (the real cookie path contains the environment prefix).

## nginx and the API door

Caddy sends everything of an environment to its harness container (`/dev/*`, `/test/*`, the rest for live) and strips the prefix. The gateway has no route in Caddy: the harness is the only public door and forwards `/api` to the gateway over the Docker network.

| | `open` (dev) | `restricted` (test, live) |
|---|---|---|
| `/api/**` to the gateway | yes | yes, with GET HEAD POST PUT PATCH DELETE OPTIONS only |
| `/health` | forwarded to the gateway | 404 |
| OpenAPI paths (`/api/openapi/...`, `/api/<slug>/openapi/...`) | forwarded | 404 |
| everything else | the app (SPA fallback to `index.html`) | the same |

Also in both: `X-Forwarded-For` from Caddy becomes the client address (`set_real_ip_from 172.16.0.0/12`) and is passed to the gateway as one value, so the gateway's per-IP rate limit sees the user; `limit_req` 360/min (burst 100) on `/api/identity/auth/refresh` and `/logout`, 60/min (burst 50) on the rest of `/api/identity/auth/`, both looser than the gateway's limits; 1 MB body limit and short header/body timeouts; security headers (`Content-Security-Policy` with `default-src 'self'`, `nosniff`, `X-Frame-Options: DENY`, `no-referrer`) on the app; hashed assets cached for a year, `index.html` and the settings files never cached. `/healthz` answers only from inside the container.

Caddy adds `Strict-Transport-Security`, `nosniff` and `no-referrer` to every response, and removes the `Server` header.

## Running everything locally

`local-deploy/` runs the whole platform, harness included, with Docker Compose (see its README). `npm run dev` then gives hot reload on top of that stack.

## Deployment

- The workflow builds the `harness` image (`core/harness-web/Dockerfile`: `npm run ci` and the build must pass, then nginx-unprivileged).
- It runs as the `harness` service of `core/deploy/compose.yml`, with `HARNESS_BASE_PATH` and `HARNESS_API_MODE` from `<env>/.env`. The app services and the harness run with a read-only root filesystem and no capabilities (`no-new-privileges` is not used: on the server it stops every container from starting).
- URLs: dev `https://codeclub.info.uvt.ro/dev/` (API at `/dev/api/...`), test `/test/`, live `/` (API at `/api/...`). The refresh cookie path is `<prefix>/api/identity/auth`, set in identity's config by `init.sh`.

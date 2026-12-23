# Decisions

- **The harness is the only public door; the gateway has no route in Caddy.** The browser app and its API share one origin: no CORS, and the `SameSite=Strict` refresh cookie works as designed (a separate API host would make it cross-site and need CSRF protection). One public surface to harden. The cost is one nginx hop. If third parties ever need the APIs, a separate hostname pointing at the gateway is a small Caddy block.
- **Same path and same image in every environment.** Browser and Postman both use `/<prefix>/api/...`. Dev differs only by `HARNESS_API_MODE=open` (dev also exposes `/health` and the OpenAPI paths), so dev exercises the same hop as live.
- **Runtime configuration, not build arguments.** Images are built once per commit and promoted by tag, so the base path and API URL are rendered by the container at start (`config.js`, `<base href>`). Assets are relative.
- **Access token in memory only.** A reload restores the session through the refresh cookie; nothing a script can read survives a reload (XSS cannot steal a long-lived credential). The strict CSP backs this up.
- **One shared refresh.** Concurrent 401s wait for one refresh call (see identity's backlog: concurrent refresh looks like reuse).
- **Retries only where safe.** The axios interceptor retries idempotent requests; react-query does not retry.
- **Biome only** for linting and formatting; `npm run ci` runs in the Docker build, so a lint or type error fails the image.
- **Tests only for pure logic, no generated API clients yet** (by choice; no DOM test environment).
- **Read-only containers.** The harness and the app services run read-only and without capabilities; they write only to a tmpfs `/tmp`. `no-new-privileges` was tried and dropped: on the server it makes `exec` fail for the dotnet binary and the harness entrypoint alike.
- **The redesign is reviewed in code, not in Figma.** The first draft (colours, components, screens) was built in Figma, but its MCP is capped per month and that was not enough to iterate. The Figma file stays as a reference; changes are made in code and reviewed on `/styleguide` and on dev.
- **Dark mode is a class on `<html>`, not a second set of screens.** The semantic colours in `index.css` change under `.dark`; every component uses the semantic names, so nothing is drawn twice. The brand has no official dark theme: it uses near-black `#061719` and off-white `#f7f3ed` only.
- **Logo, language and theme live in the header on every page**, so a visitor can switch before logging in. On small screens (under 640 px) language and theme move into the profile menu.
- **"My profile" is a button with no action** until the profile frontend exists (it will open as a tab).
- **The styleguide is public and not translated.** It is a developer page, so it is exempt from the rule that all text is in both language files.
- **Forgot password answers the same for every address** (identity does the same), and the resend button counts down the two minutes identity enforces instead of failing.
- **Icons and fonts are packages bundled by Vite** (`lucide-react`, `@fontsource-variable/lexend`), so the CSP stays `'self'` only.

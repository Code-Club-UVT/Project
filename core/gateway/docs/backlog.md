# Backlog and open points

## Next steps
- Docker compose for everything (PostgreSQL, core-api, gateway, project APIs) on a private network where only the gateway publishes a port. Core-api needs its own `Dockerfile` (listed in `core/core-api/docs/backlog.md`).
- A SELECT-only database user for the gateway, and its connection string (`ConnectionStrings__PostgresConnection`) in the deployment.
- Point the SPA at the gateway (`/api/identity/...`, `/api/core/...`) and set `Cors__AllowedOrigins`.

## Open decisions
- **Real client IP**: behind another reverse proxy (nginx, a load balancer) the gateway sees the proxy as the client, which breaks the per-IP rate limit. Add `UseForwardedHeaders` with the trusted proxy.
- **Several gateway instances**: caches and rate limiters are per instance. Use a distributed cache / shared limiter if it scales out.
- **Push instead of poll**: PostgreSQL LISTEN/NOTIFY (or a version row) to update routes and drop cached access immediately.
- **Active health checks**: configured when a project has a `HealthUrl`, but not exercised by the tests (a destination being marked unhealthy and recovering). With a single destination YARP still tries it when it is unhealthy.
- **Unknown routes answer 401** for anonymous requests (the fallback policy of `platform-kit`) and 404 for authenticated ones. Probably fine; revisit if the SPA needs to tell them apart.
- **Per-project settings**: timeouts, body size limits, API rate limits, extra allowed origins are global today. Only the frontend rate limit can be set per project (configuration, not the database).
- **Streaming, WebSockets, large uploads**: YARP supports them, nothing here was tested with them.
- **Monitoring**: a status endpoint or dashboard that shows project health (from the probes), request metrics and the cache state; OpenTelemetry or Prometheus.
- **Request logging / audit**: log denied requests (403/401) with user, project and reason in a queryable store (see core-api backlog).
- **Edge token revocation**: a disabled user is refused after the access cache time; a stolen edge token otherwise works until it expires (15 minutes).
- **Identity path allow-list**: the whole `/api/identity/**` is anonymous at the gateway; identity decides per endpoint. Fine while identity is the only one that knows its endpoints.
- **Tests that need a real database or a running proxy** (phase 2, not built): `ProjectAccessService` (the three-table read), `ProjectConfigPoller` and a request through YARP end to end. `Gateway.Tests` covers the route builder, the cache, the token exchange, the access middleware and the wiring with fakes.
- **Startup order**: routes load a moment after start; `/health` stays 503 until then. A probe-based start order in compose makes this invisible.
- **PassThrough only for identity**: core-api now has a CHECK constraint (`TokenMode <> 'PassThrough' OR IsSystem`). The gateway could additionally honour `PassThrough` only for the `identity` slug.
- **Access query**: `ProjectAccessService` runs two queries per cache miss (user, membership); one joined query would halve the load (open from the code review).

## TODO: public route for each API's OpenAPI schema

- Add a second, more specific route per project: `/api/<slug>/openapi/{**rest}`, `Order = -1`, authorization policy `anonymous`, GET only, the normal rate limit, no token exchange (nothing sensitive is forwarded). Core already has an anonymous route; this makes the Exchange-mode projects reachable too.
- Do the same for the `openapi` sub-path inside `ProxyConfigBuilder.TryBuild`, with a test that a project route still requires a token everywhere else.
- Context and design: platform-kit/docs/backlog.md (OpenAPI schema for the planned APIM-like app).

## Review findings not fixed yet (2026-11-09)
- **Forwarded headers**: `Proxy:TrustedNetworks` defaults to all of `172.16.0.0/12`, so any container on the shared Docker network could set `X-Forwarded-For` and dodge the per-IP rate limit. Narrow it to the harness container's network or address.
- **`/apps/<slug>/` is anonymous** (by design), limited to 300 requests per minute per IP and app. Set `RateLimiting:Projects:<slug>:FrontendPerMinute` once an app's file count is known: 50 users behind one address get about 6 files each per minute at the default. Slugs of projects with a frontend can be discovered.
- **Load**: the server was never tested with many users at once; run a load test on dev before the first large session.
- **Access staleness**: a revoked or disabled user keeps access for up to `AccessCacheSeconds` (30 s) at the gateway, and up to the access-token lifetime (15 min) on identity's own endpoints.
- **Internal trust**: the internal key and the JWKS download travel over plain HTTP inside the Docker network (`AllowInsecureJwksUrl`).

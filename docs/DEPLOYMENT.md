# Deployment

The current live release is deployed on Render and MongoDB Atlas. See [LIVE_DEPLOYMENT.md](LIVE_DEPLOYMENT.md) for verified URLs, resource IDs and test results. Local builds and validation do not create cloud infrastructure.

## MongoDB Atlas

Create a dedicated Atlas project and replica-set cluster for the portfolio demo. Create a database user limited to the DataVault database, set network access for the Render deployment, require TLS, and enable managed backups appropriate to the plan. Set `MONGODB_URI` to the SRV URI with the `datavault` database selected and majority write concern. Keep this URI server-side. Use different credentials for backups and staging recovery. Apply `npm run db:migrate` against the target before opening the demo; API startup also runs the idempotent v1 migration.

Storage grows per active visitor because each owns 55,500 records and snapshots. Start with a small `MAX_DEMO_WORKSPACES` and inspect actual storage/CPU usage. Use paid capacity suitable for transactions and backup volume. Automatically expiring disposable workspaces are not a substitute for a platform storage quota.

## Render API, worker and Redis

Connect the owned GitHub repository and create a Blueprint from `render.yaml`. It defines a Next.js web service, Node API, separate persistent worker and private Redis-compatible Key Value instance with noeviction policy and journal/snapshot persistence. All are in Singapore. The web/API use free compute; the worker and queue incur platform charges. Review the plan before provisioning.

Supply the same `MONGODB_URI` for API and worker. The Blueprint wires the API's `WEB_HOST` to the frontend hostname, and the web's build-time `API_HOST` to the API hostname. The API computes the allowed HTTPS origin from `WEB_HOST`; Next.js proxies same-origin `/api/*` requests to `API_HOST`. For an alternative frontend host, explicitly set `WEB_ORIGIN=https://<your-domain>` on the API. `SESSION_SECRET` is generated on the API. Redis URLs are wired through `fromService`. The API build compiles TypeScript; the worker runs `apps/api/dist/worker.js`. Health endpoint `/api/health` tests MongoDB and Redis. Use one API instance with the in-process IP limiter; add a shared edge/gateway limiter before horizontal API scaling. Workers can scale only after concurrency tests and queue throughput review.

Run `node scripts/validate-deployment.mjs` to compare the YAML with Render’s current public schema. This validates structure, not account capacity, Atlas connectivity, costs or successful deployment. Use `render blueprints validate render.yaml` when Render CLI is installed for account/platform validation.

## Vercel web

Import the same repository as a Next.js project, selecting **apps/web** as the root directory. Keep access to files outside the root enabled for npm workspace dependencies. `apps/web/vercel.json` installs from the monorepo root and builds the web workspace. Set build-time `API_URL=https://<datavault-api>.onrender.com`, without a trailing slash. The Next.js rewrite proxies `/api` to Render, preserving same-origin cookie authentication. Set the API’s `WEB_ORIGIN` to the final Vercel origin, then redeploy the API. Preview origins require deliberately separate staging configuration; there is no wildcard credentialed CORS allowance.

Use HTTPS for both services. Set a custom domain on Vercel and update `WEB_ORIGIN` if it changes. `API_URL` is consumed when Next.js builds: changing it requires a web rebuild. No `NEXT_PUBLIC_MONGODB_URI`, Redis password or session secret is needed by the web project.

## CI and release verification

`.github/workflows/ci.yml` installs dependencies on Node 22, runs lint/typecheck/Vitest, builds production output, installs Chromium, starts a disposable replica set with Redis and runs the browser workflow. Tests generate visual and performance artifacts. Render's Blueprint uses `checksPass` automatic deployment. Branch protection remains an owner repository setting. No repository tokens or deploy hooks are embedded in the workflow.

The CI stack uses web 3095 / API 4095 to match Playwright. A successful release requires the same walkthrough on the deployed domain: demo entry, import, duplicate rejection, snapshot, rename, restore, verification, performance, audit, read-only role and mobile navigation. Check worker logs and `/api/health`; verify HTTPS cookies, no credentials in client bundles, and no cross-workspace access.

## Docker

`docker-compose.yml` starts loopback MongoDB/Redis for local development. The API Dockerfile builds Express on Node 22 and runs as the non-root `node` user. To run the worker from that image, override the command with `node apps/api/dist/worker.js`. Provide server environment variables at runtime. The Compose database has no authentication and is intentionally bound to loopback: do not deploy that development Compose configuration publicly.

References: [Render Blueprint specification](https://render.com/docs/blueprint-spec), [Render secret configuration](https://render.com/docs/configure-environment-variables), [Vercel monorepos](https://vercel.com/docs/monorepos).

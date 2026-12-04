# DataVault

A working database migration, integrity, snapshot and recovery portfolio application for **BIT-WOLF**. Fictional brand: **DataVault**, with the **Northstar Commerce** dataset. This is an isolated public demonstration, not a production database administration console.

**[Try the live application](https://datavault-web-wbxd.onrender.com)** · [API health](https://datavault-api-wbxd.onrender.com/api/health) · [GitHub](https://github.com/Annus-Ahmed/datavault). Choose a role and select **Try Live Demo**; no registration is required. Free Render web services can take a minute to wake after inactivity. See the [live deployment record](docs/LIVE_DEPLOYMENT.md) for resources and verification.

## Stack and architecture

- Web: Next.js App Router, React, TypeScript, Tailwind CSS 4, shadcn-style Radix UI primitives, Lucide, TanStack Query, React Hook Form/Zod, Recharts, bundled Inter fonts.
- API: Express 5, TypeScript, Mongoose, Zod, bcrypt, opaque server-side sessions, Helmet, CORS and rate limits.
- Persistence: MongoDB replica set / Atlas, Redis with BullMQ and a separately deployed worker.
- Verification: Vitest, Supertest against a real replica set, Playwright browser workflows.

The mandatory MongoDB stack supersedes the PostgreSQL/Prisma section of the brief. MongoDB `explain('executionStats')` replaces SQL EXPLAIN ANALYZE; controlled `mongodump` / `mongorestore` scripts replace pg_dump. No SQL, arbitrary commands, external database credentials, mobile applications or real notification services are exposed to visitors.

## Local installation

Use Node.js 22.12 or newer, npm, Docker Desktop (or a MongoDB replica set and Redis installed separately).

```sh
npm ci
cp .env.example .env
docker compose up -d
npm run db:migrate
npm run dev
```

On PowerShell, copy the environment file with `Copy-Item .env.example .env`. Set a randomly generated `SESSION_SECRET`, minimum 32 characters. Docker Compose initializes a local single-node MongoDB replica set; allow its health check to finish before migrating. The Docker infrastructure is for loopback development only. The default manual development URLs are web `http://localhost:3000`, API `http://127.0.0.1:4000`. The web server proxies `/api/*`, so the browser never receives database credentials. Start a demo to seed a private dataset. `npm run db:seed` can also create a disposable fixture workspace, but intentionally does not print its session token.

### Self-contained Windows demonstration in this workspace

The local `.demo` directory contains a development MongoDB binary and a community Redis Windows build. These binaries are ignored by Git and are not production dependencies.

```sh
npm run demo
```

Open **http://127.0.0.1:3095**. Dedicated API port: 4095, MongoDB: 27025, Redis: 6387. MongoDB files and Redis AOF persist under `.demo`; stop using Ctrl+C. The demo runner uses dedicated ports to avoid other portfolio projects. For a fresh clone, use Docker instructions above, or install MongoDB and Redis locally and configure `.env`; the ignored Windows binaries are not distributed with the repository. `npm run demo -- --production` serves the built web application; first build with `API_URL=http://127.0.0.1:4095 npm run build` (PowerShell: `$env:API_URL='http://127.0.0.1:4095'; npm run build`).

## Demo accounts and walkthrough

Registration is not needed. **Try Live Demo** creates a new workspace and signs in as the chosen role. Convenient identities: `admin@datavault.demo`, `operator@datavault.demo`, `auditor@datavault.demo`; the selected identity exists only in that visitor’s workspace. Demo password: `VaultDemo!2026` (overridable with `DEMO_PASSWORD`). The UI uses the role selector rather than requiring password entry. The `/api/login` endpoint verifies bcrypt credentials within the current workspace; it cannot log into another visitor’s workspace.

| Role | Permissions |
| --- | --- |
| Database administrator | All isolated operations, including restore and reset |
| Data operator | Read, import, edit/delete eligible records, snapshot, performance, authorized retry/cancel |
| Read-only auditor | Overview, records, quality, job reports, audit, performance history, snapshot verification |

1. Start an administrator demo. Its actual records are 5,000 customers, 500 products and 50,000 orders.
2. Open **Migration studio**, choose Customer and **Download sample**. Upload the downloaded CSV.
3. Preview the source, map the columns and validate. The initial customer sample accepts three rows and rejects three (duplicate, bad email, missing values).
4. Import valid records. Results update from the persistent worker, with a downloadable JSON report. Reimport the same file: previously accepted IDs/emails are rejected as duplicates.
5. Open **Snapshots & recovery** and create a named snapshot. Track its worker job in **Job activity**.
6. Open **Datasets**, search `DEMO-C101` and edit Elena Park’s name. Alternatively, delete an unreferenced imported record or an order. Referenced customers/products cannot be deleted.
7. Verify and preview the snapshot, then confirm restore. The worker creates a pre-restore recovery point, restores in a transaction and verifies the count.
8. Search `DEMO-C101` again: Elena Park is restored. Inspect the restore report and audit entry.
9. Run **Performance lab**. Inspect measured wall time, server time, documents/keys examined, five repeated execution plans and revenue aggregation.
10. Explore the quality formulas, role restrictions, light/dark modes, job retry and safe queued-job cancellation. **Reset demo** restores the original seed records and preserves history.

## Commands

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run db:migrate
npm run db:seed
node scripts/validate-deployment.mjs
```

Tests need a running Redis at `TEST_REDIS_URL` (default `redis://127.0.0.1:6387` for the demo runner). Tests launch their own real MongoDB replica set and use a unique queue. On a fresh clone mongodb-memory-server downloads MongoDB 8.0.17, or set `MONGOMS_SYSTEM_BINARY` to a compatible binary. Playwright defaults to the running demo on port 3095. CI creates separate test infrastructure and runs the same checks.

## Source map

```text
apps/web/app/                    App Router entry, layout and responsive styles
apps/web/components/console/     One module per operations screen, shared UI
apps/web/components/ui/          Accessible Button and Dialog primitives
apps/api/src/models/             Metadata, business-record schemas and indexes
apps/api/src/routes/             REST routing, authorization and validation
apps/api/src/controllers/        Live overview, dataset, record and quality reports
apps/api/src/middleware/         Session authentication and role checks
apps/api/src/validators/         Bounded source parsing and business validation
apps/api/src/services/           Transactions, snapshots, jobs, seed and metrics
tests/                          Unit, integration and browser workflow checks
scripts/                        Local runner, schema validation, backup/recovery
docs/                           Architecture, security, deployment and operations
```

## Deployment and operational documentation

- [Architecture & API](docs/ARCHITECTURE.md)
- [Deployment: Vercel, Render and Atlas](docs/DEPLOYMENT.md)
- [Backup and recovery runbook](docs/BACKUP_RECOVERY.md)
- [Security and demo boundaries](docs/SECURITY.md)
- [Measured performance results](docs/PERFORMANCE.md)
- [Roadmap](PROJECT_PLAN.md) and [development progress](DEVELOPMENT_PROGRESS.md)

The live release runs the Next.js frontend, Express API, separate BullMQ worker and private persistent Key Value queue on Render, with the isolated datavault database on MongoDB Atlas Cluster1. The root render.yaml reproduces this topology; Vercel remains an alternative frontend deployment. All database credentials and session secrets are supplied through secret environment variables.

## Intentional limits

CSV and JSON only; XLSX is not accepted. Maximum 2 MB source content and 2,000 rows per migration, 3 MB JSON request limit, bounded snapshots, expiring workspaces and safe predefined performance queries. Logical snapshots live in MongoDB and share its failure domain; they complement independent backups. Performance comparisons force the same query through a collection scan and an existing index; they do not claim a guaranteed speedup or modify shared indexes. This demonstration is designed for bounded portfolio traffic; capacity planning, external observability and verified disaster recovery are required before treating it as a production operations product. Android/iOS instructions do not apply because no mobile application is included.

# Development progress

## Completed
- Sidebar scrolls vertically within the viewport on desktop and mobile; fixed-size contents remain reachable in short windows, with keyboard focus and contained scrolling. Added matching SVG and ICO DataVault tab icons.
- Applied the Cyber Cyan palette (2 December 2026): Cyber Cyan primary, Deep Ocean secondary, Electric Cyan accent, Obsidian Navy default background, Silver White text. Retained light-mode preferences and semantic status colours; charts and focus indicators follow the active theme.
- Architecture, role matrix, database schema, API and milestone roadmap.
- Next.js/React/TypeScript console with eight functional operations views, responsive navigation, Inter typography, light/dark mode, accessible dialogs, loading/error/empty states and toast feedback.
- Express/Mongoose API with server-side HMAC-digested sessions, bcrypt demo identities, Zod validation, role authorization, fixed-origin policy, upload and rate limits.
- Per-visitor expiring workspaces, 5,000 customers, 500 products and 50,000 orders each, scoped reads/writes and audit events.
- CSV/JSON preview, column mapping, required/type/date/email/reference/money validation, duplicate rejection, valid-row imports, repeated-import safety and downloadable reports.
- Redis/BullMQ persistent import/snapshot/restore/performance jobs, actual persisted state, retries, safe queued cancellation and worker failure reporting.
- Snapshot-consistent SHA-256 logical backups, integrity/model/reference checks, pre-restore recovery points, transactional business-record replacement, count verification and staged reset.
- Live data-quality formulas, aggregation-based overview, actual indexed/collection query plans, repeated timings and pagination measurements.
- README, environment template, Docker infrastructure, Atlas/Render/Vercel deployment configuration, CI workflow, controlled backup/recovery scripts and runbook.
- Render Blueprint validated against its current JSON schema; dependency audit reports zero vulnerabilities after patching Vitest and csv-parse.

## Under development
- None. Implementation and local verification complete.

## Remaining
- An independent full Atlas backup/recovery drill remains an external operations task requiring a separate recovery environment.

## Discovered issues
- No Docker executable available for an actual Docker image build.
- Full Atlas disaster-recovery tools cannot be exercised without a separate authorized recovery environment.

## Resolved issues
- Conflicting PostgreSQL/Prisma requirements resolved in favor of mandatory MongoDB/Mongoose.
- Duplicate MongoDB index declaration corrected.
- Empty mapping persistence fixed with explicit Mongoose minimize configuration and worker fallback.
- Test queues isolated from the live demo worker.
- Dedicated local ports avoid other running portfolio applications.
- Worker redelivery recognizes completed operation ledgers; snapshot/restore/import completion commits with the operation.
- Restore bulk writes now follow model/reference/checksum validation, reducing document-construction overhead while preserving transaction safety.
- Literal search escaping corrected and tested.
- Vulnerable CSV parser and test-runner dependency versions patched.
- Root environment-file resolution and explicit web/API development port separation fixed for npm workspace commands.

## Testing results
- Sidebar/favicon release d1d68728e588b2fb6d07901301d7ab462a0bd8f3: full GitHub CI passed (17 unit/API tests, lint, typecheck, production builds, two browser workflows). All Render application services deployed live. Public-browser verification passed wheel/keyboard scrolling, reachable footer and scroll containment at 1440×480, 390×500 and 667×320; SVG/ICO requests and metadata passed; no JavaScript errors.
- Cyber Cyan update: lint, typecheck and production web build passed. Browser checks confirmed exact palette values, default dark mode, retained light preference after reload, mobile width and no JavaScript errors. Measured contrast: body 15.27:1, button labels 5.11:1, active navigation 5.04:1.
- Final expanded suite: 17 unit/API integration tests passed against actual MongoDB replica set and Redis, including interrupted-claim replay and worker restart persistence.
- Lint, API/web typecheck and API/Next.js production builds passed.
- Two Playwright browser stories passed against the optimized production web build: full import → snapshot → modification → restore → performance workflow and read-only auditor restrictions/logout.
- Mobile width check, drawer navigation and dark-mode toggle passed at 390px. Populated desktop/mobile/dark screenshots captured and inspected. Final browser rerun: both stories passed in 1.7 minutes.
- Idempotent migration CLI verified against the running replica set.
- Measured performance evidence and raw plans saved in docs/PERFORMANCE.md and docs/performance-results.json.
- Current public Render JSON schema validation passed.
- npm audit: zero vulnerabilities (including development dependencies).

## Known limitations
- CSV/JSON supported; XLSX intentionally excluded.
- Public logical snapshots are bounded to 11 MB content. Local defaults allow 20 retained points; the live deployment allows four (including pre-restore recovery points), six active workspaces and thirty jobs per workspace. Workspaces expire after 24 hours.
- Full database backups are separate administrator CLI scripts, not public endpoints; an actual Atlas recovery drill remains an external deployment check.
- The laboratory compares forced MongoDB scan strategies; measured results depend on shared-host/cache conditions and do not guarantee a speedup.
- IP limits are in-process; deploy one API instance unless adding a shared gateway limiter.
- No mobile app, real emails, SMS, payments or external database connection services are included.

## Deployment status
- Published to https://github.com/Annus-Ahmed/datavault, main, release 53804c8c9260ae3630c740afba2950d2d99043be. Personal-account GitHub Actions passed lint, typecheck, 17 unit/integration tests, production builds and both Linux browser workflows.
- Deployed on 4 December 2026 to annusmughal@icloud.com, workspace tea-d64qfmf5r7bs739elreg. Blueprint exs-dc9g6qui0phs73ak32f0 synchronized; web, API and worker deployments are live with a private persistent Redis-compatible queue.
- Live application: https://datavault-web-wbxd.onrender.com. API health: https://datavault-api-wbxd.onrender.com/api/health. Both health routes returned 200 with MongoDB and queue connected.
- Atlas Cluster1, Project 0, hosts the separate datavault database through the Cluster1-scoped datavault_render user with readWrite only on datavault. Secrets are absent from Git.
- Both live Chromium browser stories passed (3.0 minutes): real import, snapshot, edit, transactional recovery, measured performance, desktop/mobile navigation, themes, read-only authorization and logout.
- See docs/LIVE_DEPLOYMENT.md for deployment IDs, plans, measured evidence and additional live security results.

# DataVault implementation roadmap

## Architecture established before implementation
Next.js App Router / React / TypeScript web client calls an Express REST API. MongoDB stores operational metadata separately from fictional business records. Redis/BullMQ processes persistent jobs. Mongoose transactions protect imports, snapshots and restores; MongoDB replica sets are required. No mobile application is needed.

## Schema and relationships
Workspace → User, Dataset, ImportJob, Backup, RestoreJob, PerformanceTest, QueryMetric, SystemEvent, AuditLog. BusinessRecord references Dataset and has a compound unique dataset/model/key index. DatasetSchema defines customer/product/order fields; ColumnMapping and ValidationResult embed in ImportJob; ImportError embeds rejected row details. Backup embeds canonical logical records with SHA-256 checksum. All access is scoped by an expiring workspace session. Currency uses integer cents.

## Structure
apps/web/app, components/ui; apps/api/src/{models,middleware,services,validators,routes}; tests; scripts; docs; samples. Shared request schemas live in API validators.

## Permissions and navigation
Administrator: all isolated workspace operations including reset and restore. Operator: imports, snapshots, edits and performance tests. Auditor: read-only. Navigation: Overview, Datasets, Migration studio, Data quality, Snapshots & recovery, Performance lab, Job activity, Audit trail. Demo entry creates an isolated workspace; role selection creates a server-authorized restricted identity.

## API
POST /api/demo, /api/login, /api/logout; GET /api/session, /api/overview, /api/datasets, /api/records, /api/jobs, /api/backups, /api/audit, /api/quality, /api/performance; POST /api/import/validate, /api/import, /api/backups, /api/backups/:id/verify, /api/backups/:id/restore, /api/performance, /api/reset; PATCH/DELETE /api/records/:id; POST /api/jobs/:id/retry, /api/jobs/:id/cancel; GET /api/jobs/:id/report, /api/samples/:model.

## Milestones
1. Foundation, schemas, authentication and isolation.
2. Seed, import parsing/mapping/validation and persistent jobs.
3. Integrity snapshots, transaction restoration, quality and real explain measurements.
4. Responsive application and complete workflow.
5. Integration/E2E tests, typecheck, lint, builds, deployment and recovery documentation.

## Stack resolution
Mandatory MongoDB/Mongoose overrides PostgreSQL/Prisma/SQL requirements. MongoDB executionStats replaces EXPLAIN ANALYZE; mongodump/mongorestore replaces pg_dump. Public backups are logical dataset snapshots, not full server backups. XLSX is excluded to keep upload parsing bounded; CSV and JSON are supported.

## Milestone status
- [x] Foundation, scoped models, schema validation, indexes, migration and session/role authorization.
- [x] Realistic seed, bounded parsers, mapping, validation, idempotent imports and persistent jobs.
- [x] Snapshot integrity, transactional recovery, quality formulas, actual query/pagination measurements.
- [x] Eight responsive functional UI views connected to backend services.
- [x] Deployment/backup/security/architecture documentation and reproducible provider configuration.
- [x] Expanded regression results: 17 unit/integration tests and two production-browser workflows passed; screenshot review completed.

The implementation uses a typed unified job collection rather than duplicating ImportJob/RestoreJob state across collections. Mapping, validation results and row errors are bounded embedded documents. See docs/ARCHITECTURE.md for the final model mapping.

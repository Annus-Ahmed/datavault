# Architecture and API

The web application renders a public entry and an authenticated console. A same-origin Next.js rewrite forwards REST calls to Express. Authentication uses a 256-bit random HttpOnly cookie; only an HMAC-SHA-256 digest keyed by SESSION_SECRET is persisted in Session. Rotating this secret invalidates existing sessions. Workspace identity comes exclusively from that server session, never from a client-supplied tenant ID. A workspace expires after 24 hours.

## Persistence

Operational collections: Workspace, User, Session, Dataset, DatasetSchema, ImportJob (a unified typed job collection for import/backup/restore/performance), Backup, PerformanceTest, QueryMetric, SystemEvent, AuditLog, Migration. `RestoreJob` is represented by a job with `type=restore`; `ColumnMapping`, `ValidationResult` and `ImportError` are bounded embedded job payload/result documents. They are intentionally not separate unbounded collections. `BusinessRecord` alone contains fictional customer, product and order documents. Dataset/ObjectId references and workspace scope separate these from operational metadata.

Business records have unique `(workspace, generation, model, key)` indexes, customer-email uniqueness and a compound customer-order lookup index. Money is integer cents, validated as safe nonnegative integers. Customer and product IDs referenced by orders are checked in service transactions. MongoDB does not provide relational foreign keys, so every supported write path validates these references and referenced deletion is blocked.

Imports touch the dataset document inside a transaction to serialize consistency-sensitive changes, revalidate against current records, insert valid rows and commit the report. Snapshot reads use snapshot-consistent transactions. Restores verify the SHA-256 content checksum and count, lock the dataset, create a pre-restore backup, replace the business records and verify count within one transaction. Operational metadata remains outside the replacement. Reset builds a new generation, atomically changes the active generation, then removes the previous generation.

Version 1 migration builds indexes and upserts the predefined destination schemas, then records its version idempotently. Replica sets or Atlas are required. Standalone MongoDB cannot satisfy the transaction requirements.

## Jobs

Express stores a job document and queues its ObjectId in Redis/BullMQ. A separate worker processes one job at a time. Persisted status moves queued → running → completed/failed; queued cancellation is atomic and a cancelled job cannot be claimed. Imports, snapshots and restores commit their completion ledger with the operation, so stalled-worker redelivery can safely recognize a completed job. Failed retries create a new job with the original bounded payload. Running destructive jobs cannot be cancelled mid-transaction. Redis uses AOF locally / durable managed storage in deployment and noeviction policy. MongoDB and Redis must both be retained during restart.

## API surface

All paths below start with `/api`. All private reads require a valid workspace session; write routes also enforce role and JSON/origin policies.

| Method | Path | Result |
| --- | --- | --- |
| GET | /health | MongoDB ping and Redis connectivity |
| POST | /demo | New isolated seeded workspace + selected role session |
| POST | /login, /logout | Workspace-local bcrypt login / revoke session |
| GET | /session, /overview, /datasets | Session and live aggregate state |
| GET | /records?model=&search=&page=&sort= | Bounded searched, sorted, paginated business records |
| PATCH / DELETE | /records/:id | Rename eligible record / safe reference-protected deletion |
| GET | /samples/:model | Intentionally malformed CSV sample |
| POST | /import/validate | Parse, preview, map and validate source |
| POST | /import | Persistent import job |
| GET | /jobs, /jobs/:id/report | History / downloadable report |
| POST | /jobs/:id/retry, /jobs/:id/cancel | Authorized retry / queued cancellation |
| GET / POST | /backups | Metadata history / logical snapshot job |
| POST | /backups/:id/verify | Integrity, record counts and bounded preview |
| POST | /backups/:id/restore | Administrator-only recovery job |
| GET | /quality, /audit, /performance | Collected quality, audit and measured performance |
| POST | /performance | Predefined repeated query comparison job |
| POST | /reset | Administrator-only staged seed reset |

Errors use a JSON `message`, with appropriate 400/401/403/404/409/413/415/422/429 codes. API responses never include password hashes, session digests or database connection strings.

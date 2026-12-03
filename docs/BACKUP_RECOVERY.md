# Backup and recovery runbook

## Public logical dataset snapshots

Snapshots capture the active workspace’s customer/product/order records under a snapshot-consistent transaction. Each stores a creation timestamp, canonical record count, JSON byte size and SHA-256 content checksum. They do not capture users, sessions, jobs, migration history or audit logs. Snapshot storage is bounded to 11 MB canonical content and 20 retained snapshots per workspace, including recovery points. Logical snapshot retention is seven days, but the disposable workspace and all of its data expire at 24 hours. Keep the public demo’s resource limits separate from a real retention policy.

To restore, an administrator verifies and previews a saved snapshot. The API checks ownership, role, expiry, count and checksum. The queued worker re-verifies content, creates a pre-restore recovery point, replaces the isolated business records and verifies the restored count within a transaction. Any failure aborts the transaction; the job shows its failure and can be retried by an authorized administrator. A recovery point consumes snapshot capacity. At capacity, start a fresh demo session; do not expect unlimited rollback history.

Successful restore results include before/after counts, recovery point ID and a recovered-record preview. View the JSON report and append-only audit trail. Because MongoDB snapshots share the database failure domain, they protect against controlled application-level changes, not loss of the Atlas cluster.

## Controlled full database backup

Install MongoDB Database Tools on the administrator’s machine. These scripts are CLI-only, accept no public HTTP input and execute fixed commands with argument arrays and no shell interpolation.

```sh
# Set an authorized, non-production database URI in the environment.
CONTROLLED_BACKUP_URI='mongodb+srv://<user>:<password>@<cluster>/datavault' node scripts/backup.mjs
```

PowerShell:

```powershell
$env:CONTROLLED_BACKUP_URI='mongodb+srv://<user>:<password>@<cluster>/datavault'
node scripts/backup.mjs
```

The archive is written to `backups/datavault-<timestamp>.archive.gz`. Keep that directory out of version control. Encrypt and copy archives to independent restricted object storage; record a SHA-256 digest separately. Never print credentials in build logs. Logical backups of a live workload require an appropriate consistency strategy: pause application/worker writes for this controlled script, or use Atlas managed point-in-time/continuous backups for production recovery objectives. This script does not claim cluster-wide point-in-time consistency.

## Separate recovery target

```powershell
$env:CONTROLLED_RESTORE_URI='mongodb+srv://<recovery-user>:<password>@<separate-cluster>/'
$env:RESTORE_DATABASE='datavault_recovery_drill'
node scripts/restore.mjs backups/datavault-<timestamp>.archive.gz
```

The restore script requires a different URI from `MONGODB_URI`, a target name starting `datavault_recovery_`, and namespace remapping from `datavault.*`. It never runs `--drop`. Use a fresh target namespace; repeated drills should use new names to avoid merging with stale records. A separately authenticated recovery cluster is strongly preferred. The operator controls credentials and must verify that the target is truly isolated.

After restoring, compare collection counts, unique indexes, dataset generations and representative business records. Point a staging API at the recovery database and run the workflow/security tests. Test missing/corrupt archives, failed credentials and interrupted backups. Record measured RPO/RTO from a real drill rather than inventing guarantees. These full-tool scripts cannot be executed in the public demo and have not been verified against a real Atlas recovery environment in this workspace.

Suggested operational policy: daily encrypted managed backups, seven daily and four weekly recovery points, monthly restore drills, least-privilege access, and documented ownership. This is a proposed real deployment policy, not a scheduled service implemented by the demo.

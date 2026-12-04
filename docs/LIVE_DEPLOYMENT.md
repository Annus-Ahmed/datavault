# Live deployment record

Verified on 4 December 2026 (Asia/Karachi). All three application services report successful Render deployments and the Blueprint is synchronized.

## Sidebar and favicon update

Release d1d68728e588b2fb6d07901301d7ab462a0bd8f3 adds viewport-contained vertical sidebar scrolling, keyboard focus, and matching SVG/ICO tab icons. [GitHub CI](https://github.com/Annus-Ahmed/datavault/actions/runs/47402373515) passed all checks. Frontend deployment dep-dc9gpc0ae00c739igmq0, API dep-dc9gpc0ae00c739igmj0 and worker dep-dc9gpc0ae00c739igmvg are live on this release.

Live browser checks passed at 1440×480, 390×500 and 667×320: mouse wheel and keyboard scroll the sidebar, its footer remains reachable, and scrolling stays inside the panel. SVG and ICO endpoints returned 200 with icon metadata present. No browser JavaScript errors occurred. URLs below are unchanged; the source commit listed in the baseline section records the original full-workflow verification.

## URLs and source

- Application: https://datavault-web-wbxd.onrender.com — choose a role and Try Live Demo; no registration.
- API health: https://datavault-api-wbxd.onrender.com/api/health
- Same-origin health: https://datavault-web-wbxd.onrender.com/api/health
- GitHub: https://github.com/Annus-Ahmed/datavault, main; account email verified as bc210427058aam@vu.edu.pk.
- Application commit: 53804c8c9260ae3630c740afba2950d2d99043be.
- Passing CI: https://github.com/Annus-Ahmed/datavault/actions/runs/47364272940 — lint, typecheck, 17 unit/integration tests, production builds and two Chromium workflows on Linux.
- Original BIT-WOLF repository preserved as a separate Git remote.

## Render resources

Account: annusmughal@icloud.com. Workspace: My Workspace, tea-d64qfmf5r7bs739elreg. Region: Singapore.

Blueprint: https://dashboard.render.com/blueprint/exs-dc9g6qui0phs73ak32f0

| Resource | ID | Plan | Deployment |
| --- | --- | --- | --- |
| Next.js frontend | srv-dc9g7nbl550s73c2aeu0 | Free | dep-dc9g7nrl550s73c2ahb0 — live |
| Express API | srv-dc9g7mjl550s73c2abq0 | Free | dep-dc9g8erl550s73c2clgg — live |
| BullMQ worker | srv-dc9g7mjl550s73c2abpg | 0.5c-512mb | dep-dc9g7mrl550s73c2adig — live |
| Private Key Value | red-dc9g7hbl550s73c29r1g | 256mb | Connected; noeviction; journal/snapshot persistence |

Worker and queue incur platform charges. Free web services can sleep after inactivity and require a cold start. Automatic deployment uses checksPass. The web proxies API requests on the same origin; the API accepts writes only from its configured frontend origin. Secrets are supplied through Render environment variables. The local .env.render is Git-ignored and excluded from publication.

Live limits: six active workspaces, four snapshots per workspace including pre-restore points, thirty jobs per workspace. Datasets expire after 24 hours; cleanup runs hourly while the API is awake and before a new demo is created. Capacity is bounded for shared Atlas storage.

## MongoDB Atlas

- Project: Project 0, 6b10cd844d52677b2af2c445.
- Cluster: Cluster1, AWS Mumbai AP_SOUTH_1, MongoDB 8.0.39-patch-a3d00565977.
- Dashboard: https://cloud.mongodb.com/v2/6b10cd844d52677b2af2c445#clusters
- Database: datavault; business records are separate from operational metadata collections.
- User: datavault_render, readWrite only on datavault, scoped to Cluster1. Other databases are outside its permissions.
- Render egress ranges: 74.220.52.0/24 and 74.220.60.0/24; existing network entries retained.
- Both health routes returned HTTP 200 with database and queue connected. Schema migration and indexes initialized on startup.

The owner approved reusing Cluster1 after Atlas rejected another free cluster due to its organization quota. The empty DataVault Atlas project is unused. No unrelated application records were modified.

## Live verification

Both Chromium stories passed in 3.0 minutes on the public frontend:

1. Seed 55,500 isolated records; download/upload CSV; preview/map; validate three accepted and three rejected rows; import; create a real snapshot; edit Elena Park; verify checksum; restore transactionally with a pre-restore point; recover original value; measure query performance; verify 55,503 records; test desktop/mobile navigation and both themes.
2. Enter as auditor; verify disabled writes and API 403; inspect audit trail; sign out.

Additional live API assertions passed:

- Unauthenticated records: 401. Invalid role/pagination: 400. Empty source array: 422.
- Untrusted Origin write: 403. Secure, HttpOnly, SameSite=Lax session cookie.
- Repeated imports complete with zero new accepted rows and six rejected rows; no duplicates.
- Cross-workspace record modification and job report: 404. Other visitor cannot search imported records.
- Regex search metacharacters treated literally.
- Operator restoration: 403. Foreign snapshot verification: 404.
- Reset returns the initiating workspace to 55,500 records and preserves the other visitor's count.
- Logout invalidates the server session; subsequent session request: 401.
- No worker error logs returned during verification.

The two recorded API-verification workspaces were expired and their 111,000 business records removed. Earlier browser/interrupted test fixtures retain normal expiry. No visitor-owned data was selected for cleanup.

## Measured performance

Raw plans: [live-verification-results.json](live-verification-results.json). Five repetitions queried orders for CUS-42. The workspace had 50,000 orders / 55,503 total records; the shared physical collection held 333,009 records during testing. Wall time includes Singapore–Mumbai networking, shared load and warm caches. These measurements do not guarantee future speedups.

| Strategy | Mean wall time | Documents examined | Returned |
| --- | --- | --- | --- |
| Forced COLLSCAN | 287.240 ms | 333,009 | 10 |
| Existing compound IXSCAN | 63.561 ms | 10 | 10 |
| Offset pagination at 40,000 (three runs) | 486.375 ms | 40,020 | 20 |
| Cursor pagination at same boundary (three runs) | 64.218 ms | 20 | 20 |

The lab forces the same scoped query through a collection scan and an existing index. It does not expose arbitrary queries or create/drop shared indexes. Actual revenue aggregation results were also captured.

## Limitations

Snapshots are real application-level logical snapshots in Atlas, not independent full-cluster backups. Administrator backup/recovery scripts are documented separately; an independent Atlas disaster-recovery drill has not been performed. Docker was unavailable for a local image build. CSV/JSON are supported; XLSX and mobile applications are excluded. Free compute, shared Atlas capacity and in-process rate limits are intended for bounded portfolio traffic.

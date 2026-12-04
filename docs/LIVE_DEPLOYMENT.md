# Live deployment record

## Source and verification

- GitHub: https://github.com/Annus-Ahmed/datavault (account email confirmed as bc210427058aam@vu.edu.pk).
- Original BIT-WOLF repository remains available at https://github.com/BitWolf-Technologies/datavault; it is preserved as a separate remote.
- Branch: main
- Initial release commit: 8c789d2c4949215e869fb1541e6ea8223f1bd749
- GitHub CI: https://github.com/BitWolf-Technologies/datavault/actions/runs/47159155164
- CI passed on 3 December 2026: Linux npm install, lint, API/web type checks, 17 unit/integration tests, production build and two Chromium browser workflows.

## Database

- Atlas project: Project 0 (6b10cd844d52677b2af2c445).
- Existing cluster: Cluster1, AWS Mumbai (AP_SOUTH_1), reused with the owner's explicit approval.
- Application database: datavault; other databases are outside application permissions.
- Application user: datavault_app, readWrite on datavault, restricted to Cluster1.
- Added Render Singapore egress ranges 74.220.52.0/24 and 74.220.60.0/24; retained the existing access-list entry.
- A new free DataVault cluster was rejected by Atlas's ten-free-cluster organization limit. The empty DataVault project remains unused; it is not the live database location.
- Database credentials are supplied through Render secret environment variables and are absent from this repository.

## Render plan

On 4 December 2026, the owner selected Render account annusmughal@icloud.com and confirmed that the later spelling nnusmughal@icloud.com was a typo. Target workspace: tea-d64qfmf5r7bs739elreg. Do not provision in the old BIT-WOLF workspace. The integration first returned 403 for the target workspace and now returns Unknown tool on access checks. Browser automation also cannot initialize because the Windows sandbox helper cannot start. A workspace-scoped API key may be supplied locally through the Git-ignored .env.render file; none has been supplied yet. No live application URL has been verified.

- Workspace: My Workspace (tea-dc83h3tg1s2s738jtun0), Singapore.
- Blueprint: https://dashboard.render.com/blueprint/exs-dc8q4ve7bikc73c4fdug
- Planned resources: free Next.js web; free Express API; 0.5c-512mb worker; private 256mb Key Value with noeviction and journal-snapshot persistence.
- Automatic deployment waits for GitHub checks.
- Deployment-specific limits: six active workspaces, four snapshots per workspace (including recovery points), thirty jobs per workspace. Local defaults remain twenty workspaces, twenty snapshots and one hundred jobs.
- Status: initial planning blocked by Render's 25-resource workspace limit (24 resources already exist). Owner chose to increase the limit and retain separate services. No DataVault Render resources were created by the rejected plans.

## Live verification

Pending successful Render provisioning. A live URL is not confirmed until the API, web and worker deploys are live, health checks pass, and the migration → snapshot → modification → restore → performance workflow is tested on the public domain.

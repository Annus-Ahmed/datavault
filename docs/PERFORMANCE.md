# Measured performance evidence

Generated from the actual integration test against a local MongoDB replica set on 1 December 2026. These are measured results, not sample dashboard statistics. Timing depends on the machine, concurrent load, network and cache state.

## Conditions

- Active workspace: 55,503 records, including 50,000 orders.
- Query: orders for CUS-42. Five repeated runs per strategy.
- Same query; forced $natural versus compound index. Collection scans examine the physical shared collection; query results are workspace-scoped. Wall-clock includes network; warm cache and shared host can affect timings.
- The integration database contains three isolated visitor workspaces. A forced physical collection scan examines all physical documents, while returning only the authorized workspace’s matches.
- Existing compound index: workspace, generation, model, data.customerId, data.date. No shared indexes were dropped.

## Query execution

| Run | Strategy | Wall time (ms) | Server time (ms) | Documents examined | Keys examined | Returned |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | collection | 599.418 | 593 | 166503 | 0 | 10 |
| 1 | index | 4.19 | 1 | 10 | 10 | 10 |
| 2 | collection | 949.635 | 946 | 166503 | 0 | 10 |
| 2 | index | 11.504 | 0 | 10 | 10 | 10 |
| 3 | collection | 642.079 | 632 | 166503 | 0 | 10 |
| 3 | index | 2.108 | 0 | 10 | 10 | 10 |
| 4 | collection | 525.802 | 523 | 166503 | 0 | 10 |
| 4 | index | 2.423 | 0 | 10 | 10 | 10 |
| 5 | collection | 509.842 | 507 | 166503 | 0 | 10 |
| 5 | index | 3.052 | 0 | 10 | 10 | 10 |

Median wall time: collection 599.418 ms; index 3.052 ms.

A lower document scan count demonstrates the index’s access-path effect. Wall time alone is not a general speedup guarantee: network overhead, warm caches and a small dataset can reduce or reverse timing gains. Server times are integer milliseconds and may be zero for fast indexed queries.

## Pagination

Offset and cursor strategies fetch 20 orders at the same measured anchor position. Anchor setup is excluded from the cursor timing. Three runs per strategy.

| Run | Strategy | Offset | Wall time (ms) | Docs | Keys | Returned |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | offset | 40000 | 1485.818 | 40020 | 40020 | 20 |
| 1 | cursor | 40000 | 4.815 | 20 | 20 | 20 |
| 2 | offset | 40000 | 1566.232 | 40020 | 40020 | 20 |
| 2 | cursor | 40000 | 4.224 | 20 | 20 | 20 |
| 3 | offset | 40000 | 1766.514 | 40020 | 40020 | 20 |
| 3 | cursor | 40000 | 4.099 | 20 | 20 | 20 |

Raw winning plans, scan counts, pagination measurements and revenue aggregation are preserved in [performance-results.json](performance-results.json). The public laboratory measures its own current workspace again; it does not replay this report.

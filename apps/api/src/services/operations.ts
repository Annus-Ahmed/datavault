import mongoose from "mongoose";
import { snapshotLimit } from "../utils/limits.js";
import { performance } from "node:perf_hooks";
import {
  BusinessRecord,
  Dataset,
  Backup,
  Job,
  AuditLog,
  PerformanceTest,
  QueryMetric,
  Workspace,
} from "../models/index.js";
import { canonical, hash } from "./database.js";
import { validateRows, schemas, type ModelName } from "../validators/import.js";
export async function context(
  workspace: any,
  session?: mongoose.ClientSession,
) {
  if (
    !(await Workspace.exists({
      _id: workspace,
      expiresAt: { $gt: new Date() },
    }).session(session || null))
  )
    throw new Error("Workspace expired");
  const dataset = await Dataset.findOne({ workspace }).session(session || null);
  if (!dataset) throw new Error("Dataset not found");
  return { workspace, dataset: dataset._id, generation: dataset.generation };
}
export async function validation(
  workspace: any,
  model: ModelName,
  rows: any[],
  mapping: Record<string, string>,
  session?: mongoose.ClientSession,
) {
  const scope = await context(workspace, session);
  const records = await BusinessRecord.find(scope)
    .session(session || null)
    .select("model key data.email")
    .lean();
  return validateRows(
    model,
    rows,
    mapping,
    new Set(records.filter((r) => r.model === model).map((r) => r.key!)),
    new Set(
      records.filter((r) => r.model === "customer").map((r) => r.data.email),
    ),
    new Set(records.filter((r) => r.model === "customer").map((r) => r.key!)),
    new Set(records.filter((r) => r.model === "product").map((r) => r.key!)),
  );
}
export async function snapshot(
  workspace: any,
  name: string,
  kind = "manual",
  session?: mongoose.ClientSession,
  jobId?: string,
): Promise<any> {
  if (!session) {
    const transaction = await mongoose.startSession();
    let backup: any;
    try {
      await transaction.withTransaction(
        async () => {
          backup = await snapshot(workspace, name, kind, transaction, jobId);
        },
        { readConcern: { level: "snapshot" }, maxCommitTimeMS: 30000 },
      );
      return backup;
    } finally {
      await transaction.endSession();
    }
  }
  const scope = await context(workspace, session);
  if (
    (await Backup.countDocuments({ workspace }).session(session)) >=
    snapshotLimit()
  )
    throw new Error("Snapshot limit reached");
  const records = await BusinessRecord.find(scope)
    .session(session || null)
    .select("model key data -_id")
    .lean();
  const content = canonical(records);
  if (Buffer.byteLength(content) > 11_000_000)
    throw new Error("Snapshot exceeds safe 11 MB logical snapshot limit");
  const [backup] = await Backup.create(
    [
      {
        workspace,
        dataset: scope.dataset,
        name,
        kind,
        records: JSON.parse(content),
        count: records.length,
        bytes: Buffer.byteLength(content),
        checksum: hash(content),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    ],
    session ? { session } : {},
  );
  if (jobId) await completeJob(jobId, { backup: backup._id }, session);
  return backup;
}
export function verifyBackup(backup: any) {
  if (!Array.isArray(backup.records)) return false;
  const customers = new Set(
    backup.records
      .filter((r: any) => r.model === "customer")
      .map((r: any) => r.key),
  );
  const products = new Set(
    backup.records
      .filter((r: any) => r.model === "product")
      .map((r: any) => r.key),
  );
  const unique = new Set<string>();
  const emails = new Set<string>();
  for (const r of backup.records) {
    const schema = schemas[r.model as ModelName];
    if (
      !schema ||
      !schema.safeParse(r.data).success ||
      r.key !== r.data.id ||
      unique.has(r.model + "/" + r.key)
    )
      return false;
    unique.add(r.model + "/" + r.key);
    if (r.model === "customer") {
      if (emails.has(r.data.email)) return false;
      emails.add(r.data.email);
    }
    if (
      r.model === "order" &&
      (!customers.has(r.data.customerId) || !products.has(r.data.productId))
    )
      return false;
  }
  return (
    backup.count === backup.records.length &&
    hash(canonical(backup.records)) === backup.checksum
  );
}
export async function restore(workspace: any, id: string, jobId?: string) {
  const session = await mongoose.startSession();
  let result: any;
  try {
    await session.withTransaction(
      async () => {
        await Dataset.updateOne(
          { workspace },
          { $inc: { __v: 1 } },
          { session },
        );
        const backup = await Backup.findOne({ _id: id, workspace }).session(
          session,
        );
        if (!backup || !verifyBackup(backup))
          throw new Error("Snapshot integrity verification failed");
        const before = await snapshot(
          workspace,
          "Automatic pre-restore recovery point",
          "pre-restore",
          session,
        );
        const scope = await context(workspace, session);
        await BusinessRecord.deleteMany(scope, { session });
        for (let i = 0; i < backup.records.length; i += 5000)
          await BusinessRecord.collection.insertMany(
            backup.records.slice(i, i + 5000).map((r: any) => ({
              ...scope,
              model: r.model,
              key: r.key,
              data: r.data,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
            { session },
          );
        const count =
          await BusinessRecord.countDocuments(scope).session(session);
        if (count !== backup.count) throw new Error("Restored count mismatch");
        await AuditLog.create(
          [
            {
              workspace,
              action: "dataset.restored",
              detail: {
                backup: id,
                before: before.count,
                after: count,
                recovery: before._id,
              },
            },
          ],
          { session },
        );
        result = {
          before: before.count,
          after: count,
          recovery: before._id,
          recovered: backup.records[0],
        };
        if (jobId) await completeJob(jobId, result, session);
      },
      { maxCommitTimeMS: 30000 },
    );
    return result;
  } finally {
    await session.endSession();
  }
}
export async function measure(workspace: any) {
  const scope = await context(workspace);
  const query = { ...scope, model: "order", "data.customerId": "CUS-42" };
  const collection = BusinessRecord.collection;
  const measurements: any[] = [];
  for (let run = 1; run <= 5; run++)
    for (const mode of ["collection", "index"]) {
      const start = performance.now();
      const explain: any = await collection
        .find(query)
        .hint(
          mode === "collection"
            ? { $natural: 1 }
            : {
                workspace: 1,
                generation: 1,
                model: 1,
                "data.customerId": 1,
                "data.date": -1,
              },
        )
        .maxTimeMS(5000)
        .explain("executionStats");
      measurements.push({
        run,
        mode,
        ms: Number((performance.now() - start).toFixed(3)),
        serverMs: explain.executionStats.executionTimeMillis,
        docs: explain.executionStats.totalDocsExamined,
        keys: explain.executionStats.totalKeysExamined,
        returned: explain.executionStats.nReturned,
        plan: explain.queryPlanner.winningPlan,
      });
    }
  const aggregation = await BusinessRecord.aggregate([
    { $match: { ...scope, model: "order" } },
    {
      $group: {
        _id: "$data.productId",
        revenueCents: { $sum: "$data.totalCents" },
        orders: { $sum: 1 },
      },
    },
    { $sort: { revenueCents: -1 } },
    { $limit: 5 },
  ]).option({ maxTimeMS: 5000 });
  const conditions = {
    engine: "MongoDB",
    records: await BusinessRecord.countDocuments(scope),
    orders: await BusinessRecord.countDocuments({ ...scope, model: "order" }),
    runs: 5,
    query: "orders for CUS-42",
    method:
      "Same query; forced $natural versus compound index. Collection scans examine the physical shared collection; query results are workspace-scoped. Wall-clock includes network; warm cache and shared host can affect timings.",
  };
  const offset = Math.min(40000, Math.max(0, conditions.orders - 20));
  const orderFilter = { ...scope, model: "order" };
  const anchor = offset
    ? await collection
        .find(orderFilter)
        .sort({ key: 1 })
        .skip(offset - 1)
        .limit(1)
        .maxTimeMS(5000)
        .next()
    : null;
  const pagination: any[] = [];
  for (let run = 1; run <= 3; run++)
    for (const mode of ["offset", "cursor"]) {
      const start = performance.now();
      const filter =
        mode === "cursor" && anchor
          ? { ...orderFilter, key: { $gt: anchor.key } }
          : orderFilter;
      let cursor = collection
        .find(filter)
        .sort({ key: 1 })
        .limit(20)
        .maxTimeMS(5000);
      if (mode === "offset") cursor = cursor.skip(offset);
      const explain: any = await cursor.explain("executionStats");
      pagination.push({
        run,
        mode,
        offset,
        ms: Number((performance.now() - start).toFixed(3)),
        docs: explain.executionStats.totalDocsExamined,
        keys: explain.executionStats.totalKeysExamined,
        returned: explain.executionStats.nReturned,
        plan: explain.queryPlanner.winningPlan,
      });
    }
  const test = await PerformanceTest.create({
    workspace,
    conditions,
    measurements,
    aggregation,
    pagination,
  });
  await QueryMetric.insertMany(
    measurements.map((m) => ({ workspace, test: test._id, ...m })),
  );
  return test;
}
async function completeJob(
  id: string,
  result: any,
  session?: mongoose.ClientSession,
) {
  await Job.updateOne(
    { _id: id },
    {
      $set: {
        status: "completed",
        progress: 100,
        result,
        finishedAt: new Date(),
      },
      $push: { logs: "Operation committed and verified" },
    },
    session ? { session } : {},
  );
}
export async function processJob(id: string) {
  const job = await Job.findOneAndUpdate(
    { _id: id, status: { $in: ["queued", "running"] } },
    {
      $set: { status: "running", startedAt: new Date(), progress: 10 },
      $inc: { attempts: 1 },
      $push: { logs: "Worker acquired job" },
    },
  );
  if (!job) return;
  try {
    let result: any;
    const w = job.workspace;
    const p = job.payload;
    if (job.type === "import") {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const dataset = await Dataset.findOneAndUpdate(
            { workspace: w },
            { $inc: { __v: 1 } },
            { session, new: true },
          );
          if (!dataset) throw new Error("Dataset missing");
          const report = await validation(
            w,
            p.model,
            p.rows,
            p.mapping || {},
            session,
          );
          const scope = {
            workspace: w,
            dataset: dataset._id,
            generation: dataset.generation,
          };
          if (report.valid.length)
            await BusinessRecord.insertMany(
              report.valid.map((d) => ({
                ...scope,
                model: p.model,
                key: d.id,
                data: d,
              })),
              { session },
            );
          await AuditLog.create(
            [
              {
                workspace: w,
                action: "import.completed",
                detail: {
                  accepted: report.accepted,
                  rejected: report.rejected,
                },
              },
            ],
            { session },
          );
          result = report;
          await completeJob(id, result, session);
        });
      } finally {
        await session.endSession();
      }
    }
    if (job.type === "backup")
      result = {
        backup: (await snapshot(w, p.name, "manual", undefined, id))._id,
      };
    if (job.type === "restore") result = await restore(w, p.backup, id);
    if (job.type === "performance") result = { test: (await measure(w))._id };
    if (job.type === "performance")
      await Job.updateOne(
        { _id: id },
        {
          $set: {
            status: "completed",
            progress: 100,
            result,
            finishedAt: new Date(),
          },
          $push: { logs: "Operation committed and verified" },
        },
      );
  } catch (error) {
    console.error("DataVault worker operation failed", error);
    await Job.updateOne(
      { _id: id },
      {
        $set: {
          status: "failed",
          error: error instanceof Error ? error.message : "Job failed",
          finishedAt: new Date(),
        },
        $push: {
          logs: "Operation failed; transactional changes rolled back where applicable",
        },
      },
    );
    throw error;
  }
}

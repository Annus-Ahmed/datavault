import { literalSearch } from "../utils/search.js";
import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";
import mongoose from "mongoose";
import { z } from "zod";
import {
  BusinessRecord,
  Dataset,
  DatasetSchema,
  Job,
  Backup,
  QueryMetric,
  AuditLog,
} from "../models/index.js";
import { context } from "../services/operations.js";
import { getQueue } from "../services/queue.js";
import { fields } from "../validators/import.js";
const w = (req: AuthRequest) => req.auth!.workspace;
export const getDatasets = async (req: AuthRequest, res: Response) => {
  res.json({
    datasets: await Dataset.find({ workspace: w(req) }).lean(),
    schemas: await DatasetSchema.find().lean(),
  });
};
export const getOverview = async (req: AuthRequest, res: Response) => {
  const scope = await context(w(req));
  const [counts, jobs, backups, metrics, events] = await Promise.all([
    BusinessRecord.aggregate([
      { $match: scope },
      { $group: { _id: "$model", count: { $sum: 1 } } },
    ]),
    Job.find({ workspace: w(req) })
      .select("-payload -result.valid -result.errors")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    Backup.find({ workspace: w(req) })
      .select("-records")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    QueryMetric.find({ workspace: w(req) })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    AuditLog.find({ workspace: w(req) })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
  ]);
  const totals = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json({
    totals,
    total: Object.values(totals).reduce((a: any, b: any) => a + b, 0),
    jobs,
    backups,
    metrics,
    events,
    health: {
      database: mongoose.connection.readyState === 1,
      queue: await getQueue()
        .getJobCounts()
        .then(() => true)
        .catch(() => false),
    },
    dataset: await Dataset.findOne({ workspace: w(req) }),
  });
};
export const getRecords = async (req: AuthRequest, res: Response) => {
  const q = z
    .object({
      model: z.enum(["customer", "product", "order"]).default("customer"),
      search: z.string().max(100).default(""),
      page: z.coerce.number().int().min(1).max(10000).default(1),
      sort: z.enum(["asc", "desc"]).default("asc"),
    })
    .parse(req.query);
  const scope = await context(w(req));
  const search = literalSearch(q.search);
  const filter = {
    ...scope,
    model: q.model,
    ...(search
      ? {
          $or: [
            { key: { $regex: search, $options: "i" } },
            { "data.name": { $regex: search, $options: "i" } },
            { "data.email": { $regex: search, $options: "i" } },
          ],
        }
      : {}),
  };
  const [records, total] = await Promise.all([
    BusinessRecord.find(filter)
      .sort({ key: q.sort === "asc" ? 1 : -1 })
      .skip((q.page - 1) * 20)
      .limit(20)
      .lean()
      .maxTimeMS(5000),
    BusinessRecord.countDocuments(filter).maxTimeMS(5000),
  ]);
  res.json({ records, total, page: q.page, pages: Math.ceil(total / 20) });
};
export const getQuality = async (req: AuthRequest, res: Response) => {
  const scope = await context(w(req));
  const records = await BusinessRecord.find(scope)
    .select("model key data")
    .lean();
  const customers = new Set(
    records.filter((r) => r.model === "customer").map((r) => r.key),
  );
  const products = new Set(
    records.filter((r) => r.model === "product").map((r) => r.key),
  );
  let complete = 0,
    valid = 0,
    references = 0,
    orders = 0;
  for (const r of records) {
    if (
      fields[r.model as keyof typeof fields].every(
        (f) => r.data[f] !== undefined && r.data[f] !== "",
      )
    )
      complete++;
    if (r.model === "order") {
      orders++;
      if (customers.has(r.data.customerId) && products.has(r.data.productId))
        references++;
    }
    const check =
      r.model === "customer"
        ? z.email().safeParse(r.data.email).success
        : r.model === "product"
          ? Number.isSafeInteger(r.data.priceCents) && r.data.priceCents >= 0
          : Number.isSafeInteger(r.data.totalCents) &&
            r.data.totalCents >= 0 &&
            !isNaN(Date.parse(r.data.date));
    if (check) valid++;
  }
  const imports = await Job.find({
    workspace: w(req),
    type: "import",
    status: "completed",
  })
    .select("result.total result.rejected result.duplicates")
    .lean();
  res.json({
    total: records.length,
    complete,
    valid,
    unique: new Set(records.map((r) => r.model + "/" + r.key)).size,
    references,
    orders,
    imported: imports.reduce((n, j) => n + (j.result?.total || 0), 0),
    rejected: imports.reduce((n, j) => n + (j.result?.rejected || 0), 0),
    duplicates: imports.reduce((n, j) => n + (j.result?.duplicates || 0), 0),
  });
};

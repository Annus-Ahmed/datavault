import {
  getOverview,
  getQuality,
  getRecords,
  getDatasets,
} from "../controllers/reporting.js";
import { Router } from "express";
import { snapshotLimit } from "../utils/limits.js";
import type { Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { rateLimit } from "express-rate-limit";
import { authenticate, permit, type AuthRequest } from "../middleware/auth.js";
import {
  createDemo,
  sessionDigest,
  seedRecords,
} from "../services/database.js";
import { context, validation, verifyBackup } from "../services/operations.js";
import { getQueue, enqueue } from "../services/queue.js";
import {
  User,
  Session,
  Dataset,
  BusinessRecord,
  Job,
  Backup,
  AuditLog,
  PerformanceTest,
} from "../models/index.js";
import { fields, requestSchema, parseSource } from "../validators/import.js";
export const router = Router();
const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 86400000,
};
const asyncRoute =
  (fn: (req: AuthRequest, res: Response) => Promise<any>) =>
  (req: AuthRequest, res: Response, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);
const w = (req: AuthRequest) => req.auth!.workspace;
const audit = (req: AuthRequest, action: string, detail: any = {}) =>
  AuditLog.create({ workspace: w(req), user: req.auth!.user, action, detail });
const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const writable = permit("admin", "operator");
router.get(
  "/health",
  asyncRoute(async (_req, res) => {
    await mongoose.connection.db!.admin().ping();
    const redis = await getQueue().client;
    await redis.get("datavault:health");
    res.json({ status: "healthy", database: "connected", queue: "connected" });
  }),
);
router.post(
  "/demo",
  rateLimit({
    windowMs: 3600000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  asyncRoute(async (req, res) => {
    const { role } = z
      .object({
        role: z.enum(["admin", "operator", "auditor"]).default("admin"),
      })
      .parse(req.body);
    const demo = await createDemo(role);
    res.cookie("dv_session", demo.token, cookie);
    res.status(201).json({ user: demo.user, expiresAt: demo.expiresAt });
  }),
);
router.post(
  "/login",
  authenticate,
  asyncRoute(async (req, res) => {
    const body = z
      .object({ email: z.email(), password: z.string().max(200) })
      .parse(req.body);
    const user = await User.findOne({ workspace: w(req), email: body.email });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash!)))
      return res.status(401).json({ message: "Invalid demo credentials" });
    const token = randomBytes(32).toString("hex");
    await Session.create({
      workspace: w(req),
      user: user._id,
      tokenHash: sessionDigest(token),
      expiresAt: new Date(Date.now() + 86400000),
    });
    res.cookie("dv_session", token, cookie).json({ role: user.role });
  }),
);
router.use(authenticate);
router.get(
  "/session",
  asyncRoute(async (req, res) => {
    const user = await User.findById(req.auth!.user).select("role email");
    res.json({
      user,
      workspace: w(req),
      limits: { snapshots: snapshotLimit() },
    });
  }),
);
router.post(
  "/logout",
  asyncRoute(async (req, res) => {
    await Session.deleteOne({
      tokenHash: sessionDigest(req.cookies.dv_session),
    });
    res.clearCookie("dv_session", { path: "/" }).json({ ok: true });
  }),
);
router.get("/datasets", asyncRoute(getDatasets));
router.get("/overview", asyncRoute(getOverview));
router.get("/records", asyncRoute(getRecords));
router.patch(
  "/records/:id",
  writable,
  asyncRoute(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { name } = z
      .object({ name: z.string().trim().min(1).max(120) })
      .parse(req.body);
    const scope = await context(w(req));
    const record = await BusinessRecord.findOneAndUpdate(
      { _id: id, ...scope, model: { $in: ["customer", "product"] } },
      { $set: { "data.name": name } },
      { new: true },
    );
    if (!record)
      return res.status(404).json({ message: "Editable record not found" });
    await audit(req, "record.modified", { id, name });
    res.json(record);
  }),
);
router.delete(
  "/records/:id",
  writable,
  asyncRoute(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const scope = await context(w(req));
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Dataset.updateOne(
          { _id: scope.dataset },
          { $inc: { __v: 1 } },
          { session },
        );
        const record = await BusinessRecord.findOne({
          _id: id,
          ...scope,
        }).session(session);
        if (!record) throw new Error("Record not found");
        if (record.model !== "order") {
          const field =
            record.model === "customer" ? "data.customerId" : "data.productId";
          if (
            await BusinessRecord.exists({
              ...scope,
              model: "order",
              [field]: record.key,
            }).session(session)
          )
            throw new Error(
              "Record is referenced by orders. Modify its name or delete an unreferenced import instead.",
            );
        }
        await BusinessRecord.deleteOne({ _id: id, ...scope }, { session });
        await AuditLog.create(
          [
            {
              workspace: w(req),
              user: req.auth!.user,
              action: "record.deleted",
              detail: { id, key: record.key },
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    res.json({ ok: true });
  }),
);
router.post(
  "/import/validate",
  writable,
  asyncRoute(async (req, res) => {
    const b = requestSchema.parse(req.body);
    const rows = parseSource(b.content, b.format);
    const report = await validation(w(req), b.model, rows, b.mapping);
    res.json({
      ...report,
      valid: report.valid.slice(0, 10),
      preview: rows.slice(0, 5),
      columns: Object.keys(rows[0]),
      fields: fields[b.model],
    });
  }),
);
router.post(
  "/import",
  writable,
  asyncRoute(async (req, res) => {
    const b = requestSchema.parse(req.body);
    const rows = parseSource(b.content, b.format);
    if (
      (await Job.countDocuments({
        workspace: w(req),
        status: { $in: ["queued", "running"] },
      })) >= 3
    )
      return res
        .status(429)
        .json({ message: "Wait for active jobs to finish" });
    const job = await enqueue(
      w(req),
      "import",
      { model: b.model, rows, mapping: b.mapping },
      req.auth!.user,
    );
    await audit(req, "import.queued", { job: job.id });
    res.status(202).json(job);
  }),
);
router.get(
  "/jobs",
  asyncRoute(async (req, res) => {
    res.json(
      await Job.find({ workspace: w(req) })
        .select("-payload -result.valid")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
    );
  }),
);
router.get(
  "/jobs/:id/report",
  asyncRoute(async (req, res) => {
    const job = await Job.findOne({
      _id: objectId.parse(req.params.id),
      workspace: w(req),
    }).lean<any>();
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.attachment(`datavault-${job._id}.json`).json({
      type: job.type,
      status: job.status,
      result: job.result,
      error: job.error,
      logs: job.logs,
    });
  }),
);
router.post(
  "/jobs/:id/cancel",
  writable,
  asyncRoute(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const job = await Job.findOneAndUpdate(
      { _id: id, workspace: w(req), status: "queued" },
      { $set: { status: "cancelled", finishedAt: new Date() } },
    );
    if (!job)
      return res
        .status(409)
        .json({ message: "Only queued jobs can be cancelled safely" });
    await audit(req, "job.cancelled", { id });
    res.json({ ok: true });
  }),
);
router.post(
  "/jobs/:id/retry",
  writable,
  asyncRoute(async (req, res) => {
    const job = await Job.findOne({
      _id: objectId.parse(req.params.id),
      workspace: w(req),
      status: "failed",
    });
    if (!job) return res.status(404).json({ message: "Failed job not found" });
    if (job.type === "restore" && req.auth!.role !== "admin")
      return res.status(403).json({ message: "Administrator required" });
    res
      .status(202)
      .json(await enqueue(w(req), job.type!, job.payload, req.auth!.user));
  }),
);
router.get(
  "/backups",
  asyncRoute(async (req, res) => {
    res.json(
      await Backup.find({ workspace: w(req) })
        .select("-records")
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
    );
  }),
);
router.post(
  "/backups",
  writable,
  asyncRoute(async (req, res) => {
    const { name } = z
      .object({ name: z.string().trim().min(1).max(100) })
      .parse(req.body);
    if ((await Backup.countDocuments({ workspace: w(req) })) >= snapshotLimit())
      return res.status(409).json({
        message:
          "Snapshot limit reached. Start a fresh demo workspace for more recovery points.",
      });
    res
      .status(202)
      .json(await enqueue(w(req), "backup", { name }, req.auth!.user));
    await audit(req, "snapshot.queued", { name });
  }),
);
router.post(
  "/backups/:id/verify",
  asyncRoute(async (req, res) => {
    const backup = await Backup.findOne({
      _id: objectId.parse(req.params.id),
      workspace: w(req),
    });
    if (!backup) return res.status(404).json({ message: "Snapshot not found" });
    const scope = await context(w(req));
    res.json({
      valid: verifyBackup(backup),
      count: backup.count,
      current: await BusinessRecord.countDocuments(scope),
      checksum: backup.checksum,
      preview: backup.records.slice(0, 5),
    });
  }),
);
router.post(
  "/backups/:id/restore",
  permit("admin"),
  asyncRoute(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const backup = await Backup.findOne({
      _id: id,
      workspace: w(req),
      expiresAt: { $gt: new Date() },
    });
    if (!backup)
      return res.status(404).json({ message: "Eligible snapshot not found" });
    if (!verifyBackup(backup))
      return res.status(409).json({ message: "Snapshot checksum mismatch" });
    if (
      await Job.exists({
        workspace: w(req),
        status: { $in: ["queued", "running"] },
      })
    )
      return res
        .status(409)
        .json({ message: "Wait for active jobs before restoring" });
    res
      .status(202)
      .json(await enqueue(w(req), "restore", { backup: id }, req.auth!.user));
    await audit(req, "restore.queued", { backup: id });
  }),
);
router.get(
  "/audit",
  asyncRoute(async (req, res) =>
    res.json(
      await AuditLog.find({ workspace: w(req) })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
    ),
  ),
);
router.get("/quality", asyncRoute(getQuality));
router.post(
  "/performance",
  writable,
  asyncRoute(async (req, res) => {
    res
      .status(202)
      .json(await enqueue(w(req), "performance", {}, req.auth!.user));
    await audit(req, "performance.queued");
  }),
);
router.get(
  "/performance",
  asyncRoute(async (req, res) =>
    res.json(
      await PerformanceTest.find({ workspace: w(req) })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ),
  ),
);
router.get(
  "/samples/:model",
  asyncRoute(async (req, res) => {
    const name = z
      .enum(["customer", "product", "order"])
      .parse(req.params.model);
    const samples = {
      customer:
        "id,name,email,city\nDEMO-C101,Elena Park,elena.park@fictional.example,London\nDEMO-C102,Marcus Reed,marcus.reed@fictional.example,Austin\nDEMO-C103,Aisha Noor,aisha.noor@fictional.example,Karachi\nDEMO-C104,Invalid Email,not-an-email,Berlin\nDEMO-C101,Elena Duplicate,elena.park@fictional.example,London\nDEMO-C105,,missing@fictional.example,\n",
      product:
        "id,name,priceCents\nDEMO-P101,Atlas Travel Dock,12900\nDEMO-P102,Invalid Price,-50\n",
      order:
        "id,customerId,productId,quantity,totalCents,date\nDEMO-O101,CUS-42,PRD-8,2,19800,2026-11-20\nDEMO-O102,DOES-NOT-EXIST,PRD-8,1,9900,2026-11-20\nDEMO-O103,CUS-42,PRD-8,1,invalid,2026-02-30\n",
    };
    res
      .type("text/csv")
      .attachment(`${name}-migration.csv`)
      .send(samples[name]);
  }),
);
router.post(
  "/reset",
  permit("admin"),
  asyncRoute(async (req, res) => {
    if (
      await Job.exists({
        workspace: w(req),
        status: { $in: ["queued", "running"] },
      })
    )
      return res
        .status(409)
        .json({ message: "Wait for active jobs before resetting" });
    const dataset = await Dataset.findOne({ workspace: w(req) });
    const generation = dataset!.generation! + 1;
    await seedRecords(w(req), dataset!._id, generation);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Dataset.updateOne(
          { _id: dataset!._id },
          { $set: { generation } },
          { session },
        );
        await AuditLog.create(
          [
            {
              workspace: w(req),
              user: req.auth!.user,
              action: "workspace.reset",
              detail: { generation },
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    await BusinessRecord.deleteMany({
      workspace: w(req),
      generation: { $ne: generation },
    });
    res.json({ ok: true });
  }),
);

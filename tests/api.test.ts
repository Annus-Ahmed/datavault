import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { writeFile, mkdir } from "node:fs/promises";
import { createApp } from "../apps/api/src/app.js";
import { connect, migrate } from "../apps/api/src/services/database.js";
import { startWorker, getQueue } from "../apps/api/src/services/queue.js";
import { Backup, Job, BusinessRecord } from "../apps/api/src/models/index.js";
import { context, processJob } from "../apps/api/src/services/operations.js";
let mongo: MongoMemoryReplSet;
let worker: ReturnType<typeof startWorker>;
const app = createApp();
const admin = request.agent(app);
const auditor = request.agent(app);
const operator = request.agent(app);
let backupId: string;
let original: any;
let workspace: any;
async function wait(id: string) {
  for (let i = 0; i < 240; i++) {
    const job = await Job.findById(id).lean();
    if (job?.status === "completed" || job?.status === "failed") return job;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Job timeout");
}
beforeAll(async () => {
  process.env.QUEUE_NAME = "datavault-test-" + Date.now();
  process.env.REDIS_URL =
    process.env.TEST_REDIS_URL || "redis://127.0.0.1:6387";
  process.env.SESSION_SECRET = "test-session-secret-at-least-32-characters";
  mongo = await MongoMemoryReplSet.create({
    binary: {
      ...(process.env.MONGOMS_SYSTEM_BINARY || existsSync(".demo/mongod.exe")
        ? {
            systemBinary:
              process.env.MONGOMS_SYSTEM_BINARY || resolve(".demo/mongod.exe"),
          }
        : { version: "8.0.17" }),
    },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await connect(mongo.getUri("datavault_test"));
  await migrate();
  worker = startWorker();
  await admin.post("/api/demo").send({ role: "admin" }).expect(201);
  await auditor.post("/api/demo").send({ role: "auditor" }).expect(201);
  await operator.post("/api/demo").send({ role: "operator" }).expect(201);
  workspace = (await admin.get("/api/session")).body.workspace;
}, 120000);
afterAll(async () => {
  await worker?.close();
  await getQueue().close();
  await mongoose.disconnect();
  await mongo?.stop();
});
describe("real database and persistent queue workflow", () => {
  it("authenticates, protects origins and does not accept role escalation", async () => {
    await request(app).get("/api/records").expect(401);
    await admin
      .post("/api/reset")
      .set("Origin", "https://evil.example")
      .send({})
      .expect(403);
    await request(app)
      .post("/api/demo")
      .send({ role: "superuser" })
      .expect(400);
    await admin.get("/api/records?model=bad").expect(400);
    await admin.get("/api/records?search=%5B").expect(200);
    expect((await admin.get("/api/records?search=.%2A")).body.total).toBe(0);
  });
  it("seeds the required counts and computes live overview", async () => {
    const { body } = await admin.get("/api/overview").expect(200);
    expect(body.totals).toEqual({ customer: 5000, product: 500, order: 50000 });
    expect(body.total).toBe(55500);
  });
  it("validates, imports good records and safely rejects repeated imports", async () => {
    const content = (await admin.get("/api/samples/customer")).text;
    const body = { model: "customer", format: "csv", content, mapping: {} };
    const result = await admin
      .post("/api/import/validate")
      .send(body)
      .expect(200);
    expect(result.body.accepted).toBe(3);
    expect(result.body.rejected).toBe(3);
    const queued = await admin.post("/api/import").send(body).expect(202);
    const done = await wait(queued.body._id);
    expect(done?.status, done?.error).toBe("completed");
    expect(done?.result.accepted).toBe(3);
    const repeated = await admin.post("/api/import").send(body).expect(202);
    const report = await wait(repeated.body._id);
    expect(report?.result.accepted).toBe(0);
    expect(report?.result.rejected).toBe(6);
    await admin.get(`/api/jobs/${queued.body._id}/report`).expect(200);
  });
  it("rejects money and reference errors; malformed imports fail without mutation", async () => {
    await admin
      .post("/api/import/validate")
      .send({ model: "order", format: "json", content: "[null]", mapping: {} })
      .expect(422);
    const content = (await admin.get("/api/samples/order")).text;
    const result = await admin
      .post("/api/import/validate")
      .send({ model: "order", format: "csv", content, mapping: {} })
      .expect(200);
    expect(result.body.accepted).toBe(1);
    expect(result.body.rejected).toBe(2);
    expect((await admin.get("/api/overview")).body.total).toBe(55503);
  });
  it("creates a persisted logical snapshot with an integrity checksum", async () => {
    const queued = await admin
      .post("/api/backups")
      .send({ name: "Integration recovery point" })
      .expect(202);
    const done = await wait(queued.body._id);
    expect(done?.status, done?.error).toBe("completed");
    backupId = String(done?.result.backup);
    const checked = await admin
      .post(`/api/backups/${backupId}/verify`)
      .send({})
      .expect(200);
    expect(checked.body.valid).toBe(true);
    expect(checked.body.count).toBe(55503);
  });
  it("isolates snapshots, records and reports across workspaces and roles", async () => {
    await auditor.post("/api/backups").send({ name: "Forbidden" }).expect(403);
    await auditor.post(`/api/backups/${backupId}/restore`).send({}).expect(403);
    await operator
      .post(`/api/backups/${backupId}/restore`)
      .send({})
      .expect(403);
    await auditor.post(`/api/backups/${backupId}/verify`).send({}).expect(404);
    const record = (await admin.get("/api/records")).body.records[0];
    await operator
      .patch(`/api/records/${record._id}`)
      .send({ name: "Cross tenant" })
      .expect(404);
    const jobs = (await admin.get("/api/jobs")).body;
    await auditor.get(`/api/jobs/${jobs[0]._id}/report`).expect(404);
  });
  it("modifies then transactionally restores original data and verifies counts", async () => {
    original = (await admin.get("/api/records?model=customer&search=DEMO-C101"))
      .body.records[0];
    await admin
      .patch(`/api/records/${original._id}`)
      .send({ name: "Changed for recovery test" })
      .expect(200);
    expect(
      (await admin.get("/api/records?search=DEMO-C101")).body.records[0].data
        .name,
    ).toBe("Changed for recovery test");
    const queued = await admin
      .post(`/api/backups/${backupId}/restore`)
      .send({})
      .expect(202);
    const done = await wait(queued.body._id);
    expect(done?.status, done?.error).toBe("completed");
    expect(done?.result.after).toBe(55503);
    const recovered = (await admin.get("/api/records?search=DEMO-C101")).body
      .records[0];
    expect(recovered.data).toEqual(original.data);
    expect(
      await Backup.countDocuments({ workspace, kind: "pre-restore" }),
    ).toBe(1);
  });
  it("blocks corrupted snapshots and referenced-record deletion", async () => {
    await Backup.updateOne(
      { _id: backupId },
      { $set: { checksum: "corrupted" } },
    );
    const checked = await admin
      .post(`/api/backups/${backupId}/verify`)
      .send({})
      .expect(200);
    expect(checked.body.valid).toBe(false);
    await admin.post(`/api/backups/${backupId}/restore`).send({}).expect(409);
    const record = (
      await admin.get("/api/records?search=CUS-42")
    ).body.records.find((r: any) => r.key === "CUS-42");
    await admin.delete(`/api/records/${record._id}`).send({}).expect(422);
  });
  it("records a genuine worker failure and permits safe cancellation", async () => {
    const job = await Job.create({
      workspace,
      type: "restore",
      payload: { backup: backupId },
    });
    await expect(processJob(job.id)).rejects.toThrow("integrity");
    expect((await Job.findById(job._id))?.status).toBe("failed");
    const queued = await Job.create({
      workspace,
      type: "backup",
      payload: { name: "Cancel" },
    });
    await admin.post(`/api/jobs/${queued.id}/cancel`).send({}).expect(200);
    expect((await Job.findById(queued._id))?.status).toBe("cancelled");
  });
  it("collects actual repeated explain measurements and aggregation evidence", async () => {
    const queued = await admin.post("/api/performance").send({}).expect(202);
    const done = await wait(queued.body._id);
    expect(done?.status, done?.error).toBe("completed");
    const { body } = await admin.get("/api/performance").expect(200);
    expect(body[0].measurements).toHaveLength(10);
    const collection = body[0].measurements.find(
      (m: any) => m.mode === "collection",
    );
    const index = body[0].measurements.find((m: any) => m.mode === "index");
    expect(collection.docs).toBeGreaterThan(50000);
    expect(index.docs).toBe(10);
    expect(index.returned).toBe(collection.returned);
    expect(body[0].pagination).toHaveLength(6);
    expect(body[0].pagination.every((p: any) => p.returned === 20)).toBe(true);
    await mkdir(".demo", { recursive: true });
    await writeFile(
      ".demo/performance-results.json",
      JSON.stringify(body[0], null, 2),
    );
  });
  it("persists queued work across worker restart and replays an interrupted claim", async () => {
    await worker.close();
    const queued = await admin
      .post("/api/backups")
      .send({ name: "Worker restart recovery" })
      .expect(202);
    expect((await Job.findById(queued.body._id))?.status).toBe("queued");
    await Job.updateOne(
      { _id: queued.body._id },
      { $set: { status: "running" } },
    );
    worker = startWorker();
    const done = await wait(queued.body._id);
    expect(done?.status, done?.error).toBe("completed");
    const count = await Backup.countDocuments({ workspace });
    await processJob(queued.body._id);
    expect(await Backup.countDocuments({ workspace })).toBe(count);
  });
  it("computes quality, resets isolated data and preserves audit history", async () => {
    const { body } = await admin.get("/api/quality").expect(200);
    expect(body.complete).toBe(body.total);
    expect(body.references).toBe(body.orders);
    await admin.post("/api/reset").send({}).expect(200);
    expect((await admin.get("/api/overview")).body.total).toBe(55500);
    expect((await auditor.get("/api/overview")).body.total).toBe(55500);
    expect(
      (await admin.get("/api/audit")).body.some(
        (e: any) => e.action === "workspace.reset",
      ),
    ).toBe(true);
    const scope = await context(workspace);
    expect(await BusinessRecord.countDocuments(scope)).toBe(55500);
  });
});

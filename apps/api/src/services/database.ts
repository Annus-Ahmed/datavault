import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { randomBytes, createHash, createHmac } from "node:crypto";
import {
  models,
  Migration,
  DatasetSchema,
  Workspace,
  Dataset,
  User,
  Session,
  BusinessRecord,
  AuditLog,
  Backup,
  Job,
  PerformanceTest,
  QueryMetric,
  SystemEvent,
} from "../models/index.js";
import { fields } from "../validators/import.js";
export const hash = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export const sessionDigest = (token: string) =>
  createHmac("sha256", process.env.SESSION_SECRET || "missing-secret")
    .update(token)
    .digest("hex");
export const canonical = (records: any[]) =>
  JSON.stringify(
    records
      .map((r) => ({ model: r.model, key: r.key, data: r.data }))
      .sort((a, b) =>
        `${a.model}/${a.key}`.localeCompare(`${b.model}/${b.key}`),
      ),
  );
export async function connect(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error("MONGODB_URI is required");
  await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 15000,
    socketTimeoutMS: 60000,
  });
}
export async function migrate() {
  await Promise.all(models.map((m) => m.init()));
  for (const [name, columns] of Object.entries(fields))
    await DatasetSchema.updateOne(
      { model: name },
      { $set: { fields: columns, required: columns } },
      { upsert: true },
    );
  await Migration.updateOne(
    { version: 1 },
    { $setOnInsert: { appliedAt: new Date() } },
    { upsert: true },
  );
}
const first = [
  "Amelia",
  "Noah",
  "Isla",
  "Oliver",
  "Maya",
  "Ethan",
  "Zara",
  "Leo",
  "Aria",
  "Felix",
];
const last = [
  "Bennett",
  "Clarke",
  "Morgan",
  "Patel",
  "Hayes",
  "Walsh",
  "Khan",
  "Brooks",
  "Reed",
  "Santos",
];
export async function seedRecords(
  workspace: any,
  dataset: any,
  generation = 1,
) {
  const records: any[] = [];
  for (let i = 1; i <= 5000; i++)
    records.push({
      workspace,
      dataset,
      generation,
      model: "customer",
      key: `CUS-${i}`,
      data: {
        id: `CUS-${i}`,
        name: `${first[i % 10]} ${last[Math.floor(i / 10) % 10]} ${i}`,
        email: `customer.${i}@northstar.example`,
        city: ["London", "Karachi", "Austin", "Singapore", "Berlin"][i % 5],
      },
    });
  for (let i = 1; i <= 500; i++)
    records.push({
      workspace,
      dataset,
      generation,
      model: "product",
      key: `PRD-${i}`,
      data: {
        id: `PRD-${i}`,
        name: `${["Atlas", "Orbit", "Vector", "Nimbus", "Pulse"][i % 5]} ${["Hub", "Sensor", "Dock", "Adapter", "Module"][Math.floor(i / 5) % 5]} ${i}`,
        priceCents: 1200 + ((i * 137) % 48000),
      },
    });
  for (let i = 1; i <= 50000; i++)
    records.push({
      workspace,
      dataset,
      generation,
      model: "order",
      key: `ORD-${i}`,
      data: {
        id: `ORD-${i}`,
        customerId: `CUS-${(i % 5000) + 1}`,
        productId: `PRD-${(i % 500) + 1}`,
        quantity: 1 + (i % 8),
        totalCents: (1200 + ((i * 137) % 48000)) * (1 + (i % 8)),
        date: `2026-${String(1 + (i % 11)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`,
      },
    });
  for (let i = 0; i < records.length; i += 5000)
    await BusinessRecord.collection.insertMany(
      records
        .slice(i, i + 5000)
        .map((r) => ({ ...r, createdAt: new Date(), updatedAt: new Date() })),
    );
}
export async function createDemo(role = "admin") {
  await expireWorkspaces();
  if (
    (await Workspace.countDocuments({ expiresAt: { $gt: new Date() } })) >=
    Number(process.env.MAX_DEMO_WORKSPACES || 20)
  )
    throw new Error(
      "Demo capacity reached. Please try again after disposable workspaces expire.",
    );
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const workspace = await Workspace.create({ expiresAt });
  const dataset = await Dataset.create({
    workspace: workspace._id,
    name: "Northstar Commerce",
    description: "Fictional retail operations · EU / US",
    generation: 1,
  });
  await seedRecords(workspace._id, dataset._id);
  const password = process.env.DEMO_PASSWORD || "VaultDemo!2026";
  const user = await User.create({
    workspace: workspace._id,
    role,
    email: `${role}@datavault.demo`,
    passwordHash: await bcrypt.hash(password, 12),
  });
  const token = randomBytes(32).toString("hex");
  await Session.create({
    workspace: workspace._id,
    user: user._id,
    tokenHash: sessionDigest(token),
    expiresAt,
  });
  await AuditLog.create({
    workspace: workspace._id,
    user: user._id,
    action: "workspace.created",
    detail: { role, records: 55500 },
  });
  return { token, user: { role, email: user.email }, expiresAt };
}
export async function expireWorkspaces() {
  const expired = await Workspace.find({ expiresAt: { $lt: new Date() } })
    .select("_id")
    .lean();
  for (const w of expired) {
    await Promise.all(
      [
        Dataset,
        User,
        Session,
        BusinessRecord,
        AuditLog,
        Backup,
        Job,
        PerformanceTest,
        QueryMetric,
        SystemEvent,
      ].map((m) => m.deleteMany({ workspace: w._id })),
    );
    await Workspace.deleteOne({ _id: w._id });
  }
}

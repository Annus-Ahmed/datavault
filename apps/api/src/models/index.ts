import mongoose, { Schema } from "mongoose";
import { schemas, type ModelName } from "../validators/import.js";
const options = { timestamps: true, strict: true, minimize: false } as const;
const scoped = {
  workspace: { type: Schema.Types.ObjectId, required: true, index: true },
};
const model = (
  name: string,
  definition: Record<string, any>,
  indexes: [Record<string, any>, Record<string, any>][] = [],
) => {
  const schema = new Schema(definition, options);
  for (const [fields, opts] of indexes) schema.index(fields, opts);
  return mongoose.model<any>(name, schema);
};
export const Workspace = model("Workspace", {
  expiresAt: { type: Date, required: true, index: true },
  generation: { type: Number, default: 1 },
});
export const User = model("User", {
  ...scoped,
  role: {
    type: String,
    enum: ["admin", "operator", "auditor"],
    required: true,
  },
  email: String,
  passwordHash: String,
});
export const Session = model("Session", {
  ...scoped,
  user: { type: Schema.Types.ObjectId, ref: "User" },
  tokenHash: { type: String, unique: true },
  expiresAt: { type: Date, expires: 0 },
});
export const Dataset = model(
  "Dataset",
  { ...scoped, name: String, description: String, generation: Number },
  [[{ workspace: 1, name: 1 }, { unique: true }]],
);
export const DatasetSchema = model("DatasetSchema", {
  model: { type: String, unique: true },
  fields: [String],
  required: [String],
});
export const BusinessRecord = model(
  "BusinessRecord",
  {
    ...scoped,
    dataset: { type: Schema.Types.ObjectId, ref: "Dataset", required: true },
    generation: { type: Number, required: true },
    model: {
      type: String,
      enum: ["customer", "product", "order"],
      required: true,
    },
    key: { type: String, required: true },
    data: {
      type: Schema.Types.Mixed,
      required: true,
      validate: {
        validator: function (this: any, value: any) {
          return (
            schemas[this.get("model") as ModelName]?.safeParse(value)
              .success === true
          );
        },
        message: "Business record failed model validation",
      },
    },
  },
  [
    [{ workspace: 1, generation: 1, model: 1, key: 1 }, { unique: true }],
    [
      { workspace: 1, generation: 1, "data.email": 1 },
      {
        unique: true,
        partialFilterExpression: {
          model: "customer",
          "data.email": { $type: "string" },
        },
      },
    ],
    [
      {
        workspace: 1,
        generation: 1,
        model: 1,
        "data.customerId": 1,
        "data.date": -1,
      },
      {},
    ],
  ],
);
export const Job = model("ImportJob", {
  ...scoped,
  type: { type: String, enum: ["import", "backup", "restore", "performance"] },
  status: {
    type: String,
    enum: ["queued", "running", "completed", "failed", "cancelled"],
    default: "queued",
  },
  progress: { type: Number, default: 0 },
  payload: Schema.Types.Mixed,
  result: Schema.Types.Mixed,
  error: String,
  logs: [String],
  startedAt: Date,
  finishedAt: Date,
  attempts: { type: Number, default: 0 },
});
export const Backup = model("Backup", {
  ...scoped,
  dataset: { type: Schema.Types.ObjectId, ref: "Dataset" },
  name: String,
  kind: String,
  records: [Schema.Types.Mixed],
  count: Number,
  bytes: Number,
  checksum: String,
  expiresAt: Date,
});
export const AuditLog = model("AuditLog", {
  ...scoped,
  user: { type: Schema.Types.ObjectId, ref: "User" },
  action: String,
  detail: Schema.Types.Mixed,
});
export const PerformanceTest = model("PerformanceTest", {
  ...scoped,
  conditions: Schema.Types.Mixed,
  measurements: [Schema.Types.Mixed],
  aggregation: Schema.Types.Mixed,
  pagination: [Schema.Types.Mixed],
});
export const QueryMetric = model("QueryMetric", {
  ...scoped,
  test: { type: Schema.Types.ObjectId, ref: "PerformanceTest" },
  mode: String,
  ms: Number,
  docs: Number,
  keys: Number,
});
export const SystemEvent = model("SystemEvent", {
  ...scoped,
  level: String,
  message: String,
});
export const Migration = model("Migration", {
  version: { type: Number, unique: true },
  appliedAt: Date,
});
// ColumnMapping, ValidationResult and ImportError are bounded embedded job documents.
export const models = [
  Workspace,
  User,
  Session,
  Dataset,
  DatasetSchema,
  BusinessRecord,
  Job,
  Backup,
  AuditLog,
  PerformanceTest,
  QueryMetric,
  SystemEvent,
  Migration,
];

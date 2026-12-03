import { Queue, Worker } from "bullmq";
import { jobLimit } from "../utils/limits.js";
import { processJob } from "./operations.js";
import { Job, SystemEvent } from "../models/index.js";
export function connection() {
  const url = new URL(process.env.REDIS_URL || "redis://127.0.0.1:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: decodeURIComponent(url.password) || undefined,
    ...(url.protocol === "rediss:" ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}
let queue: Queue;
export const getQueue = () =>
  (queue ||= new Queue(process.env.QUEUE_NAME || "datavault", {
    connection: connection(),
    defaultJobOptions: {
      removeOnComplete: { age: 86400, count: 1000 },
      removeOnFail: { age: 7 * 86400, count: 1000 },
    },
  }));
export async function enqueue(
  workspace: any,
  type: string,
  payload: any,
  _user: any,
) {
  if (
    (await Job.countDocuments({
      workspace,
      status: { $in: ["queued", "running"] },
    })) >= 3
  )
    throw new Error("Wait for active workspace jobs to finish");
  if ((await Job.countDocuments({ workspace })) >= jobLimit())
    throw new Error("Workspace job limit reached. Start a new demonstration.");
  const job = await Job.create({
    workspace,
    type,
    payload,
    logs: ["Queued for persistent worker"],
  });
  try {
    await getQueue().add(type, { id: job.id }, { jobId: job.id });
  } catch {
    await Job.updateOne(
      { _id: job._id },
      { $set: { status: "failed", error: "Queue unavailable" } },
    );
    throw new Error("Job queue unavailable");
  }
  return job;
}
export function startWorker() {
  const worker = new Worker(
    process.env.QUEUE_NAME || "datavault",
    async (j) => {
      await processJob(j.data.id);
    },
    { connection: connection(), concurrency: 1, lockDuration: 120000 },
  );
  worker.on("failed", async (j, e) => {
    if (j) {
      const job = await Job.findById(j.data.id);
      if (job)
        await SystemEvent.create({
          workspace: job.workspace,
          level: "error",
          message: e.message,
        });
    }
  });
  return worker;
}

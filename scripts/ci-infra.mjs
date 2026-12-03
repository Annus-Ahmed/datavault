import { MongoMemoryReplSet } from "mongodb-memory-server";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir(".demo", { recursive: true });
const mongo = await MongoMemoryReplSet.create({
  binary: { version: "8.0.17" },
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
await writeFile(
  ".demo/ci.env",
  `MONGODB_URI=${mongo.getUri("datavault_ci")}\nREDIS_URL=redis://127.0.0.1:6379\nSESSION_SECRET=ci-only-isolated-secret-at-least-32-characters\n`,
);
console.log("CI replica set ready");
process.on("SIGTERM", async () => {
  await mongo.stop();
  process.exit(0);
});
setInterval(() => {}, 30000);

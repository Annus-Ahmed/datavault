import { MongoMemoryReplSet } from "mongodb-memory-server";
import { spawn } from "node:child_process";
import { mkdir, access, writeFile } from "node:fs/promises";
import path from "node:path";
await mkdir(".demo/mongo", { recursive: true });
await mkdir(".demo/redis-data", { recursive: true });
const children = [];
const mongo = await MongoMemoryReplSet.create({
  binary: {
    systemBinary:
      process.env.MONGOMS_SYSTEM_BINARY || path.resolve(".demo/mongod.exe"),
  },
  instanceOpts: [{ port: 27025, dbPath: path.resolve(".demo/mongo") }],
  replSet: { count: 1, name: "datavault", storageEngine: "wiredTiger" },
});
const env = {
  ...process.env,
  MONGODB_URI: mongo.getUri("datavault"),
  REDIS_URL: "redis://127.0.0.1:6387",
  SESSION_SECRET: "local-datavault-development-secret-32-chars",
  PORT: "4095",
  API_URL: "http://127.0.0.1:4095",
  WEB_ORIGIN: "http://127.0.0.1:3095",
};
await writeFile(".demo/mongo-uri", env.MONGODB_URI);
function run(name, cmd, args) {
  const p = spawn(cmd, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.push(p);
  p.stdout.on("data", (b) => process.stdout.write(`[${name}] ${b}`));
  p.stderr.on("data", (b) => process.stderr.write(`[${name}] ${b}`));
  p.on("error", console.error);
  return p;
}
const redis =
  process.platform === "win32"
    ? path.resolve(
        ".demo/redis/Redis-8.12.0-Windows-x64-msys2/redis-server.exe",
      )
    : "redis-server";
if (process.platform === "win32") await access(redis);
run("redis", redis, [
  "--bind",
  "127.0.0.1",
  "--port",
  "6387",
  "--appendonly",
  "yes",
  "--dir",
  path.resolve(".demo/redis-data"),
]);
await new Promise((r) => setTimeout(r, 1500));
run("api", process.execPath, ["--import", "tsx", "apps/api/src/server.ts"]);
run("worker", process.execPath, ["--import", "tsx", "apps/api/src/worker.ts"]);
run("web", process.execPath, [
  "node_modules/next/dist/bin/next",
  process.argv.includes("--production") ? "start" : "dev",
  "apps/web",
  "--hostname",
  "0.0.0.0",
  "--port",
  "3095",
]);
console.log("DataVault: http://127.0.0.1:3095");
async function close() {
  for (const child of children) {
    if (process.platform === "win32")
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
      });
    else child.kill("SIGTERM");
  }
  await mongo.stop({ doCleanup: false });
  process.exit(0);
}
process.on("SIGINT", close);
process.on("SIGTERM", close);

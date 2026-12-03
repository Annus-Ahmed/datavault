import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import "dotenv/config";
const uri = process.env.CONTROLLED_BACKUP_URI;
if (!uri)
  throw new Error(
    "Set CONTROLLED_BACKUP_URI to an authorized non-production database",
  );
mkdirSync("backups", { recursive: true });
const file = resolve(
  "backups",
  `datavault-${new Date().toISOString().replaceAll(":", "-")}.archive.gz`,
);
const result = spawnSync(
  "mongodump",
  ["--uri", uri, "--archive=" + file, "--gzip"],
  { stdio: "inherit", shell: false, windowsHide: true },
);
if (result.status !== 0)
  throw new Error(
    "mongodump failed; verify MongoDB Database Tools installation",
  );
console.log("Archive created:", file);

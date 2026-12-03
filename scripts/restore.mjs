import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import "dotenv/config";
const uri = process.env.CONTROLLED_RESTORE_URI;
const archive = process.argv[2];
const target = process.env.RESTORE_DATABASE;
if (
  !uri ||
  !archive ||
  !target ||
  !/^datavault_recovery_[a-zA-Z0-9_]+$/.test(target)
)
  throw new Error(
    "Set CONTROLLED_RESTORE_URI, RESTORE_DATABASE=datavault_recovery_<name>, and supply an archive path.",
  );
if (uri === process.env.MONGODB_URI)
  throw new Error("Restore URI must differ from application URI");
const result = spawnSync(
  "mongorestore",
  [
    "--uri",
    uri,
    "--archive=" + resolve(archive),
    "--gzip",
    "--nsFrom",
    "datavault.*",
    "--nsTo",
    `${target}.*`,
  ],
  { stdio: "inherit", shell: false, windowsHide: true },
);
if (result.status !== 0) throw new Error("mongorestore failed");
console.log("Restored to separate recovery namespace:", target);

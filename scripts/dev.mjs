import "dotenv/config";
import { spawn } from "node:child_process";
const services = [
  ["api", ["node_modules/tsx/dist/cli.mjs", "watch", "apps/api/src/server.ts"]],
  [
    "worker",
    ["node_modules/tsx/dist/cli.mjs", "watch", "apps/api/src/worker.ts"],
  ],
  [
    "web",
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "apps/web",
      "--hostname",
      "0.0.0.0",
      "--port",
      process.env.WEB_PORT || "3000",
    ],
  ],
];
const children = services.map(([name, args]) => {
  const child = spawn(process.execPath, args, {
    stdio: "inherit",
    env: process.env,
    windowsHide: true,
  });
  child.on("error", (error) => console.error(name, error));
  return child;
});
function close() {
  for (const child of children) {
    if (process.platform === "win32")
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    else child.kill("SIGTERM");
  }
  process.exit(0);
}
process.on("SIGINT", close);
process.on("SIGTERM", close);

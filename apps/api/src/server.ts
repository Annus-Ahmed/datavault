import "./config.js";
import { createApp } from "./app.js";
import { connect, migrate, expireWorkspaces } from "./services/database.js";
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
  throw new Error("SESSION_SECRET must contain at least 32 characters");
await connect();
await migrate();
const server = createApp().listen(
  Number(process.env.PORT || 4000),
  "0.0.0.0",
  () => console.log("DataVault API ready"),
);
const timer = setInterval(
  () => expireWorkspaces().catch(console.error),
  3600000,
);
timer.unref();
process.on("SIGTERM", () => server.close(() => process.exit(0)));

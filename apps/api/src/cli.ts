import "./config.js";
import mongoose from "mongoose";
import { connect, migrate, createDemo } from "./services/database.js";
await connect();
await migrate();
if (process.argv[2] === "seed") {
  const result = await createDemo("admin");
  console.log(
    "Seeded isolated workspace. Start a browser demo for a secure session.",
    result.expiresAt,
  );
}
console.log("Migration v1 applied");
await mongoose.disconnect();

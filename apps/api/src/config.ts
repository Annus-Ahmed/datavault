import { config } from "dotenv";
import { fileURLToPath } from "node:url";
// Resolve the monorepo .env consistently from either src or compiled dist.
config({
  path:
    process.env.ENV_FILE ||
    fileURLToPath(new URL("../../../.env", import.meta.url)),
  quiet: true,
});

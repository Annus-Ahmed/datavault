import "./config.js";
import { connect } from "./services/database.js";
import { startWorker } from "./services/queue.js";
await connect();
const worker = startWorker();
console.log("DataVault persistent worker ready");
process.on("SIGTERM", async () => {
  await worker.close();
  process.exit(0);
});

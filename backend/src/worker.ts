import "dotenv/config";

import { closeDatabase, connectDatabase } from "./config/database.js";
import { runDueChecks } from "./services/checkRunner.service.js";
import { runExpiryChecks } from "./services/expiry.service.js";

// Runs the API and cron-job checks, apart from the web server so a slow check
// never slows a request. Several may run side by side.
const IDLE_MS = 5000;

let stopping = false;
let wake = () => {};

const pause = () =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, IDLE_MS);
    wake = () => {
      clearTimeout(timer);
      resolve();
    };
  });

const start = async () => {
  await connectDatabase();
  console.log("🔎 PulseForge worker is checking monitors");

  const stop = () => {
    stopping = true;
    wake();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  while (!stopping) {
    try {
      // More may be waiting after a full batch, so go straight on.
      const checked = await runDueChecks();
      const dated = await runExpiryChecks();
      if (checked || dated) continue;
    } catch (error) {
      console.error("❌ Running checks failed.", error);
    }
    await pause();
  }

  await closeDatabase();
};

start().catch((error) => {
  console.error("❌ Worker startup failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

import "dotenv/config";

import app from "./app.js";
import { closeDatabase, connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { ensureTemplates } from "./services/emailTemplate.service.js";
import { checkServers, pruneHistory } from "./services/monitor.service.js";
import { loadRevokedSessions } from "./services/revocation.service.js";
import { cleanUpSessions } from "./services/session.service.js";

const CLEANUP_INTERVAL = 60 * 60 * 1000;
const MONITOR_INTERVAL = 60 * 1000;

const cleanUp = async () => {
  try {
    await cleanUpSessions();
    await pruneHistory();
  } catch (error) {
    console.error("❌ Cleanup failed.", error);
  }
};

// The every-minute check for silent servers and alert rules. Like the list of
// logged-out sessions, it assumes one server process.
let checking = false;
const monitor = async () => {
  if (checking) return;
  checking = true;
  try {
    await checkServers();
  } catch (error) {
    console.error("❌ Server check failed.", error);
  } finally {
    checking = false;
  }
};

const startServer = async () => {
  await connectDatabase();
  // Before listening, so no logged-out session slips through after a restart.
  await loadRevokedSessions();
  await ensureTemplates();
  await cleanUp();
  setInterval(cleanUp, CLEANUP_INTERVAL).unref();
  setInterval(monitor, MONITOR_INTERVAL).unref();

  const server = app.listen(env.PORT, (error) => {
    if (error) throw error;
    console.log(`🚀 PulseForge server running on port ${env.PORT}`);
  });

  const stop = () => {
    server.close(() => void closeDatabase());
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};

startServer().catch((error) => {
  console.error("❌ Application startup failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

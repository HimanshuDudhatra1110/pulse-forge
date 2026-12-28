import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { purgeExpiredSessions } from "./services/session.service.js";

const PORT = Number(process.env.PORT) || 3000;
const CLEANUP_INTERVAL = 60 * 60 * 1000;

// MySQL does not expire rows by itself.
const removeExpiredSessions = async () => {
  try {
    await purgeExpiredSessions();
  } catch (error) {
    console.error("❌ Could not remove expired sessions.", error);
  }
};

const startServer = async () => {
  try {
    await connectDatabase();

    await removeExpiredSessions();
    setInterval(removeExpiredSessions, CLEANUP_INTERVAL);

    app.listen(PORT, () => {
      console.log(`🚀 PulseForge server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ Application startup failed.");

    if (error instanceof Error) {
      console.error(error.message);
    }

    process.exit(1);
  }
};
startServer();

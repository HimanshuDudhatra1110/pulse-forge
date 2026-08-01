import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const PORT = Number(process.env.PORT) || 3000;

const startServer = async () => {
  try {
    await connectDatabase();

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

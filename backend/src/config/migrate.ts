import "dotenv/config";
import { runMigrations } from "./migrator.js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined in environment variables.");
}

await runMigrations(databaseUrl);
console.log("✅ Database is up to date.");

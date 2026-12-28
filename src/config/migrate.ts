import "dotenv/config";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined in environment variables.");
}

const connection = await mysql.createConnection(databaseUrl);

try {
  // Not every MySQL install creates InnoDB tables by default (WAMP uses MyISAM,
  // which ignores foreign keys and has no transactions).
  await connection.query("SET SESSION default_storage_engine = InnoDB");

  await migrate(drizzle({ client: connection }), {
    migrationsFolder: "drizzle",
  });

  console.log("✅ Database is up to date.");
} finally {
  await connection.end();
}

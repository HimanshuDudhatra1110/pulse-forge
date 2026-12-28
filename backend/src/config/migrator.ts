import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

// Resolves to backend/drizzle from both src/config and dist/config.
const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

export const runMigrations = async (databaseUrl: string) => {
  const connection = await mysql.createConnection(databaseUrl);

  try {
    // Not every MySQL install creates InnoDB tables by default (WAMP uses
    // MyISAM, which ignores foreign keys and has no transactions).
    await connection.query("SET SESSION default_storage_engine = InnoDB");
    await migrate(drizzle({ client: connection }), { migrationsFolder });
  } finally {
    await connection.end();
  }
};

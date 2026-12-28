import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

import { env } from "./env.js";

export const pool = mysql.createPool(env.DATABASE_URL);

// Some installs (WAMP among them) turn strict mode off, and MySQL then cuts off
// over-long values instead of rejecting them. This is MySQL 8's default mode.
pool.on("connection", (connection) => {
  connection.query(
    "SET SESSION sql_mode = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'",
  );
});

export const db = drizzle({ client: pool });

export const connectDatabase = async () => {
  const connection = await pool.getConnection();
  connection.release();

  const { host, pathname } = new URL(env.DATABASE_URL);
  console.log(`✅ MySQL Connected: ${host}${pathname}`);
};

export const closeDatabase = () => pool.end();

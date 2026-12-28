import { mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { id, moment, pid, reference, timestamps } from "./columns.js";
import { users } from "./user.model.js";

// One row per browser a user has signed in from.
export const devices = mysqlTable(
  "devices",
  {
    id: id(),
    pid: pid(),
    userId: reference("user_id").references(() => users.id, { onDelete: "cascade" }),
    // SHA-256 of the value in the device cookie.
    keyHash: varchar("key_hash", { length: 64 }).notNull(),
    browser: varchar("browser", { length: 80 }).notNull(),
    os: varchar("os", { length: 80 }).notNull(),
    type: varchar("type", { length: 20 }).notNull(),
    userAgent: varchar("user_agent", { length: 512 }).notNull().default(""),
    lastIp: varchar("last_ip", { length: 64 }).notNull().default(""),
    lastSeenAt: moment("last_seen_at").notNull(),
    ...timestamps(),
  },
  (table) => [uniqueIndex("devices_user_key_unique").on(table.userId, table.keyHash)],
);

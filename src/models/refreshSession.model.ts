import { datetime, index, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { users } from "./user.model.js";

export const refreshSessions = mysqlTable(
  "refresh_sessions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),

    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    hashedToken: varchar("hashed_token", { length: 64 }).notNull(),

    expiresAt: datetime("expires_at", { fsp: 3 }).notNull(),

    userAgent: varchar("user_agent", { length: 512 }).notNull().default(""),

    ipAddress: varchar("ip_address", { length: 64 }).notNull().default(""),

    createdAt: datetime("created_at", { fsp: 3 })
      .notNull()
      .$defaultFn(() => new Date()),

    updatedAt: datetime("updated_at", { fsp: 3 })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [index("refresh_sessions_expires_at_idx").on(table.expiresAt)],
);

export type RefreshSessionType = typeof refreshSessions.$inferSelect;

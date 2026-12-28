import { index, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { SESSION_PID_LENGTH } from "../utils/pid.js";
import { id, moment, pid, reference, timestamps } from "./columns.js";
import { devices } from "./device.model.js";
import { users } from "./user.model.js";

// One row per sign-in.
export const sessions = mysqlTable(
  "sessions",
  {
    id: id(),
    pid: pid(SESSION_PID_LENGTH),
    userId: reference("user_id").references(() => users.id, { onDelete: "cascade" }),
    deviceId: reference("device_id").references(() => devices.id, {
      onDelete: "cascade",
    }),
    // The jti of the only refresh token accepted for this session.
    refreshTokenId: varchar("refresh_token_id", { length: 36 }).notNull(),
    signInIp: varchar("sign_in_ip", { length: 64 }).notNull().default(""),
    lastIp: varchar("last_ip", { length: 64 }).notNull().default(""),
    lastUsedAt: moment("last_used_at").notNull(),
    expiresAt: moment("expires_at").notNull(),
    revokedAt: moment("revoked_at"),
    ...timestamps(),
  },
  (table) => [
    index("sessions_expires_at_idx").on(table.expiresAt),
    index("sessions_revoked_at_idx").on(table.revokedAt),
  ],
);

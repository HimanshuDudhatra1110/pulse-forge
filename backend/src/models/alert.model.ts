import {
  index,
  int,
  json,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";
import { id, moment, pid } from "./columns.js";
import { monitors } from "./monitor.model.js";
import { servers } from "./server.model.js";

// The log of alert emails, with each email exactly as it was built.
export const alerts = mysqlTable(
  "alerts",
  {
    id: id(),
    pid: pid(),
    // One of the two says where the alert came from.
    serverId: int("server_id", { unsigned: true }).references(() => servers.id, {
      onDelete: "cascade",
    }),
    monitorId: int("monitor_id", { unsigned: true }).references(() => monitors.id, {
      onDelete: "cascade",
    }),
    type: mysqlEnum("type", ["down", "reminder", "recovery", "alert"]).notNull(),
    rule: varchar("rule", { length: 40 }),
    recipients: json("recipients").$type<string[]>().notNull(),
    subject: varchar("subject", { length: 255 }).notNull(),
    status: mysqlEnum("status", ["pending", "sent", "failed", "skipped"]).notNull(),
    // How often sending was tried, and when a pending email is due next.
    attempts: int("attempts").notNull().default(0),
    nextAttemptAt: moment("next_attempt_at"),
    error: varchar("error", { length: 500 }),
    body: mediumtext("body"),
    createdAt: moment("created_at").notNull(),
  },
  (table) => [
    index("alerts_server_time_idx").on(table.serverId, table.createdAt),
    index("alerts_time_idx").on(table.createdAt),
    index("alerts_monitor_idx").on(table.monitorId),
    index("alerts_due_idx").on(table.status, table.nextAttemptAt),
  ],
);

export type Alert = typeof alerts.$inferSelect;

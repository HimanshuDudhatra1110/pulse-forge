import {
  index,
  json,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";
import { id, moment, pid, reference } from "./columns.js";
import { servers } from "./server.model.js";

// The log of alert emails, with each email exactly as it was built.
export const alerts = mysqlTable(
  "alerts",
  {
    id: id(),
    pid: pid(),
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    type: mysqlEnum("type", ["down", "reminder", "recovery", "alert"]).notNull(),
    rule: varchar("rule", { length: 40 }),
    recipients: json("recipients").$type<string[]>().notNull(),
    subject: varchar("subject", { length: 255 }).notNull(),
    status: mysqlEnum("status", ["sent", "failed", "skipped"]).notNull(),
    error: varchar("error", { length: 500 }),
    body: mediumtext("body"),
    createdAt: moment("created_at").notNull(),
  },
  (table) => [
    index("alerts_server_time_idx").on(table.serverId, table.createdAt),
    index("alerts_time_idx").on(table.createdAt),
  ],
);

export type Alert = typeof alerts.$inferSelect;

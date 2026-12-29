import {
  double,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  varchar,
} from "drizzle-orm/mysql-core";
import { moment, reference } from "./columns.js";
import { servers } from "./server.model.js";

// Open incidents: one row per rule, or per rule and disk.
export const alertStates = mysqlTable(
  "alert_states",
  {
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    rule: varchar("rule", { length: 40 }).notNull(),
    subject: varchar("subject", { length: 190 }).notNull().default(""),
    state: mysqlEnum("state", ["ok", "firing", "warning", "critical"]).notNull(),
    since: moment("since"),
    lastNotifiedAt: moment("last_notified_at"),
    // The last measured value; the reboot and batch rules keep their marker here.
    lastValue: double("last_value"),
  },
  (table) => [primaryKey({ columns: [table.serverId, table.rule, table.subject] })],
);

export type AlertState = typeof alertStates.$inferSelect;

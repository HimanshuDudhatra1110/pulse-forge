import { boolean, index, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { bigId, bytes, moment, reference } from "./columns.js";
import { servers } from "./server.model.js";

export const serverFileEvents = mysqlTable(
  "server_file_events",
  {
    id: bigId(),
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    reportId: bytes("report_id").notNull(),
    eventAt: moment("event_at").notNull(),
    event: varchar("event", { length: 80 }).notNull(),
    path: varchar("path", { length: 1000 }).notNull(),
    codeLike: boolean("code_like").notNull().default(false),
    monitorMode: varchar("monitor_mode", { length: 40 }),
  },
  (table) => [
    index("server_file_events_server_time_idx").on(table.serverId, table.eventAt),
    index("server_file_events_time_idx").on(table.eventAt),
  ],
);

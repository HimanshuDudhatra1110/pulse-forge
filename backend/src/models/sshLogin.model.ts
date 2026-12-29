import { index, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { bigId, bytes, moment, reference } from "./columns.js";
import { servers } from "./server.model.js";

export const serverSshLogins = mysqlTable(
  "server_ssh_logins",
  {
    id: bigId(),
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    reportId: bytes("report_id").notNull(),
    loginAt: moment("login_at").notNull(),
    username: varchar("username", { length: 64 }).notNull(),
    sourceIp: varchar("source_ip", { length: 45 }).notNull(),
    sourcePort: int("source_port").notNull().default(0),
    authMethod: varchar("auth_method", { length: 40 }),
    status: varchar("status", { length: 20 }).notNull().default("accepted"),
  },
  (table) => [
    // A connection reported twice is stored once.
    uniqueIndex("server_ssh_logins_connection_unique").on(
      table.serverId,
      table.loginAt,
      table.username,
      table.sourceIp,
      table.sourcePort,
      table.status,
    ),
    index("server_ssh_logins_time_idx").on(table.loginAt),
  ],
);

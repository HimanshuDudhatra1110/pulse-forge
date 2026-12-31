import { index, int, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { id, moment, pid } from "./columns.js";
import { projects } from "./project.model.js";
import { servers } from "./server.model.js";

// Planned work: no alerts for the project's monitors, or for the server.
export const maintenanceWindows = mysqlTable(
  "maintenance_windows",
  {
    id: id(),
    pid: pid(),
    // Exactly one of the two is set.
    projectId: int("project_id", { unsigned: true }).references(() => projects.id, {
      onDelete: "cascade",
    }),
    serverId: int("server_id", { unsigned: true }).references(() => servers.id, {
      onDelete: "cascade",
    }),
    title: varchar("title", { length: 150 }).notNull(),
    startsAt: moment("starts_at").notNull(),
    endsAt: moment("ends_at").notNull(),
  },
  (table) => [
    index("maintenance_project_idx").on(table.projectId, table.endsAt),
    index("maintenance_server_idx").on(table.serverId, table.endsAt),
  ],
);

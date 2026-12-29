import { int, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { id, pid, timestamps } from "./columns.js";
import { servers } from "./server.model.js";

export const projects = mysqlTable("projects", {
  id: id(),
  pid: pid(),
  name: varchar("name", { length: 60 }).notNull(),
  // The server it runs on, if any. A server hosts many projects.
  serverId: int("server_id", { unsigned: true }).references(() => servers.id, {
    onDelete: "set null",
  }),
  ...timestamps(),
});

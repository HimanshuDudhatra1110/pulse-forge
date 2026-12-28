import { mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { id, pid, timestamps } from "./columns.js";

export const projects = mysqlTable("projects", {
  id: id(),
  pid: pid(),
  name: varchar("name", { length: 60 }).notNull(),
  ...timestamps(),
});

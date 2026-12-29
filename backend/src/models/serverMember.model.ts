import { mysqlEnum, mysqlTable, uniqueIndex } from "drizzle-orm/mysql-core";
import { id, reference, timestamps } from "./columns.js";
import { servers } from "./server.model.js";
import { users } from "./user.model.js";

export const serverMembers = mysqlTable(
  "server_members",
  {
    id: id(),
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    userId: reference("user_id").references(() => users.id, { onDelete: "cascade" }),
    role: mysqlEnum("role", ["owner", "member"]).notNull(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("server_members_server_user_unique").on(table.serverId, table.userId),
  ],
);

export type ServerRole = typeof serverMembers.$inferSelect.role;

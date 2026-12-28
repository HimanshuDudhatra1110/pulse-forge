import { mysqlEnum, mysqlTable, uniqueIndex } from "drizzle-orm/mysql-core";
import { id, reference, timestamps } from "./columns.js";
import { projects } from "./project.model.js";
import { users } from "./user.model.js";

export const projectMembers = mysqlTable(
  "project_members",
  {
    id: id(),
    projectId: reference("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    userId: reference("user_id").references(() => users.id, { onDelete: "cascade" }),
    role: mysqlEnum("role", ["owner", "member"]).notNull(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("project_members_project_user_unique").on(table.projectId, table.userId),
  ],
);

export type ProjectRole = typeof projectMembers.$inferSelect.role;

import {
  char,
  int,
  mysqlEnum,
  mysqlTable,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { id, moment, pid, reference, timestamps } from "./columns.js";
import { projects } from "./project.model.js";
import { servers } from "./server.model.js";
import { users } from "./user.model.js";

// An emailed invitation to someone with no account yet. It is for a project, a
// server, or only the inviter's list of people (neither set).
export const invitations = mysqlTable(
  "invitations",
  {
    id: id(),
    pid: pid(),
    // "p<id>", "s<id>" or "u<inviter id>": one invitation per email and place.
    scope: varchar("scope", { length: 20 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    invitedBy: reference("invited_by").references(() => users.id, {
      onDelete: "cascade",
    }),
    projectId: int("project_id", { unsigned: true }).references(() => projects.id, {
      onDelete: "cascade",
    }),
    serverId: int("server_id", { unsigned: true }).references(() => servers.id, {
      onDelete: "cascade",
    }),
    role: mysqlEnum("role", ["owner", "member"]).notNull().default("member"),
    // Only the hash of the link's secret is kept.
    tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: moment("expires_at").notNull(),
    ...timestamps(),
  },
  (table) => [uniqueIndex("invitations_scope_email_unique").on(table.scope, table.email)],
);

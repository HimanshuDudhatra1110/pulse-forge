import { mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { id, pid, reference, timestamps } from "./columns.js";
import { users } from "./user.model.js";

// Someone's own list of people, to pick from when adding to a project or server.
// Being on it gives no access. The person may not have an account yet.
export const contacts = mysqlTable(
  "contacts",
  {
    id: id(),
    pid: pid(),
    ownerId: reference("owner_id").references(() => users.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    ...timestamps(),
  },
  (table) => [uniqueIndex("contacts_owner_email_unique").on(table.ownerId, table.email)],
);

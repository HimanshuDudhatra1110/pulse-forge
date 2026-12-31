import { char, mysqlEnum, mysqlTable, uniqueIndex } from "drizzle-orm/mysql-core";
import { id, moment, reference } from "./columns.js";
import { users } from "./user.model.js";

// One-time links sent by email. Only the hash of the link's secret is kept.
export const userTokens = mysqlTable(
  "user_tokens",
  {
    id: id(),
    userId: reference("user_id").references(() => users.id, { onDelete: "cascade" }),
    kind: mysqlEnum("kind", ["verify", "reset"]).notNull(),
    tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: moment("expires_at").notNull(),
  },
  // Asking again replaces the earlier link.
  (table) => [uniqueIndex("user_tokens_user_kind_unique").on(table.userId, table.kind)],
);

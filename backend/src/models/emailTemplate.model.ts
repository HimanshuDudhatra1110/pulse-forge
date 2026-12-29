import {
  mediumtext,
  mysqlEnum,
  mysqlTable,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { id, pid, timestamps } from "./columns.js";

export const emailTemplates = mysqlTable(
  "email_templates",
  {
    id: id(),
    pid: pid(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    event: varchar("event", { length: 40 }).notNull(),
    // Empty for the general template; a rule key for one rule's own wording.
    rule: varchar("rule", { length: 40 }).notNull().default(""),
    name: varchar("name", { length: 150 }).notNull(),
    subject: varchar("subject", { length: 255 }).notNull().default(""),
    body: mediumtext("body").notNull(),
    status: mysqlEnum("status", ["active", "inactive"]).notNull().default("active"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("email_templates_event_rule_unique").on(table.event, table.rule),
  ],
);

export type EmailTemplate = typeof emailTemplates.$inferSelect;

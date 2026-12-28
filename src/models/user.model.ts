import { randomUUID } from "node:crypto";
import {
  boolean,
  datetime,
  mysqlEnum,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => randomUUID()),

  name: varchar("name", { length: 50 }).notNull(),

  email: varchar("email", { length: 255 }).notNull().unique(),

  password: varchar("password", { length: 255 }).notNull(),

  role: mysqlEnum("role", ["USER", "ADMIN"]).notNull().default("USER"),

  isEmailVerified: boolean("is_email_verified").notNull().default(false),

  createdAt: datetime("created_at", { fsp: 3 })
    .notNull()
    .$defaultFn(() => new Date()),

  updatedAt: datetime("updated_at", { fsp: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export type UserType = typeof users.$inferSelect;

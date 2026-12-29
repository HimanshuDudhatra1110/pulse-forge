import { boolean, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { id, pid, timestamps } from "./columns.js";

export const users = mysqlTable("users", {
  id: id(),
  pid: pid(),
  name: varchar("name", { length: 50 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["USER", "ADMIN"]).notNull().default("USER"),
  status: mysqlEnum("status", ["active", "disabled"]).notNull().default("active"),
  isEmailVerified: boolean("is_email_verified").notNull().default(false),
  ...timestamps(),
});

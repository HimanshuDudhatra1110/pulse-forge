import { bigint, customType, datetime, int, varchar } from "drizzle-orm/mysql-core";
import { PID_LENGTH } from "../utils/pid.js";

// `id` stays inside the backend. `pid` is what the API and URLs use.
export const id = () => int("id", { unsigned: true }).autoincrement().primaryKey();

export const pid = (length = PID_LENGTH) => varchar("pid", { length }).notNull().unique();

export const reference = (name: string) => int(name, { unsigned: true }).notNull();

export const moment = (name: string) => datetime(name, { fsp: 3 });

// For tables that grow by a row a minute.
export const bigId = () =>
  bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey();

// Large counters (bytes, seconds, ids of the tables above).
export const bytes = (name: string) => bigint(name, { mode: "number", unsigned: true });

export const blob = customType<{ data: Buffer }>({ dataType: () => "mediumblob" });

export const timestamps = () => ({
  createdAt: moment("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: moment("updated_at")
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

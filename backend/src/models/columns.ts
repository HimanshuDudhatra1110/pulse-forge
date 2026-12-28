import { datetime, int, varchar } from "drizzle-orm/mysql-core";
import { PID_LENGTH } from "../utils/pid.js";

// `id` stays inside the backend. `pid` is what the API and URLs use.
export const id = () => int("id", { unsigned: true }).autoincrement().primaryKey();

export const pid = (length = PID_LENGTH) => varchar("pid", { length }).notNull().unique();

export const reference = (name: string) => int(name, { unsigned: true }).notNull();

export const moment = (name: string) => datetime(name, { fsp: 3 });

export const timestamps = () => ({
  createdAt: moment("created_at")
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: moment("updated_at")
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

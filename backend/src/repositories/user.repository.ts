import { eq, getTableColumns } from "drizzle-orm";

import { db } from "../config/database.js";
import { users } from "../models/user.model.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

// Everything except the password hash.
const { password, ...safeColumns } = getTableColumns(users);

export const findUserByEmail = async (email: string) => {
  const [user] = await db.select(safeColumns).from(users).where(eq(users.email, email));
  return user;
};

export const findUserByPid = async (pid: string) => {
  const [user] = await db.select(safeColumns).from(users).where(eq(users.pid, pid));
  return user;
};

export const findUserByEmailWithPassword = async (email: string) => {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
};

export const createUser = async (data: {
  name: string;
  email: string;
  password: string;
}) => {
  const pid = await insertWithPid(PID_LENGTH, (pid) =>
    db.insert(users).values({ ...data, pid }),
  );

  // MySQL cannot return the inserted row, so read it back.
  const user = await findUserByPid(pid);
  if (!user) throw new Error("Created user could not be read back.");

  return user;
};

export const setUserRole = async (email: string, role: "USER" | "ADMIN") => {
  const [result] = await db.update(users).set({ role }).where(eq(users.email, email));
  return result.affectedRows > 0;
};

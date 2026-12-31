import { asc, count, eq, getTableColumns, like, or } from "drizzle-orm";

import { db } from "../config/database.js";
import { projectMembers } from "../models/projectMember.model.js";
import { users } from "../models/user.model.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";
import { contains } from "../utils/sql.js";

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
  role?: "USER" | "ADMIN";
  isEmailVerified?: boolean;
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

export const updateUser = async (
  userId: number,
  changes: Partial<{
    name: string;
    password: string;
    role: "USER" | "ADMIN";
    status: "active" | "disabled";
    isEmailVerified: boolean;
  }>,
) => {
  await db.update(users).set(changes).where(eq(users.id, userId));
};

export const findUserIdByPid = async (pid: string) => {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.pid, pid));
  return user?.id;
};

export const listUsers = async (
  search: string,
  page: { limit: number; offset: number },
) => {
  const term = search ? contains(search) : "";
  const where = term ? or(like(users.name, term), like(users.email, term)) : undefined;

  const rows = await db
    .select({
      pid: users.pid,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
      projectCount: count(projectMembers.id),
    })
    .from(users)
    .leftJoin(projectMembers, eq(projectMembers.userId, users.id))
    .where(where)
    .groupBy(users.id)
    .orderBy(asc(users.createdAt), asc(users.id))
    .limit(page.limit)
    .offset(page.offset);

  const [total] = await db.select({ total: count() }).from(users).where(where);

  return { rows, total: total?.total ?? 0 };
};

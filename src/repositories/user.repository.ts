import { randomUUID } from "node:crypto";
import { eq, getTableColumns } from "drizzle-orm";

import { db } from "../config/database.js";
import { users } from "../models/user.model.js";

interface CreateUserData {
  name: string;
  email: string;
  password: string;
}

// The password hash is only read by findUserByEmailWithPassword.
const { password, ...publicColumns } = getTableColumns(users);

export const findUserById = async (id: string) => {
  const [user] = await db
    .select(publicColumns)
    .from(users)
    .where(eq(users.id, id));

  return user;
};

export const createUser = async (data: CreateUserData) => {
  const id = randomUUID();

  await db.insert(users).values({ id, ...data });

  // MySQL cannot return the inserted row, so read it back.
  const user = await findUserById(id);

  if (!user) {
    throw new Error("Created user could not be read back.");
  }

  return user;
};

export const findUserByEmail = async (email: string) => {
  const [user] = await db
    .select(publicColumns)
    .from(users)
    .where(eq(users.email, email));

  return user;
};

export const findUserByEmailWithPassword = async (email: string) => {
  const [user] = await db.select().from(users).where(eq(users.email, email));

  return user;
};

export const userExistByEmail = async (email: string) => {
  const user = await findUserByEmail(email);

  return user !== undefined;
};

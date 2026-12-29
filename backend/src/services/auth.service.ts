import bcrypt from "bcryptjs";

import AppError from "../errors/AppError.js";
import {
  createUser,
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserByPid,
} from "../repositories/user.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import type { ClientInfo } from "../utils/request.js";
import { startSession } from "./session.service.js";

const HASH_ROUNDS = 10;

export const hashPassword = (password: string) => bcrypt.hash(password, HASH_ROUNDS);

// Compared against when the email is unknown, so both failures take as long.
const DUMMY_HASH = bcrypt.hashSync("no-account-uses-this", HASH_ROUNDS);

type User = NonNullable<Awaited<ReturnType<typeof findUserByPid>>>;

// What the API shows about a user: the pid, never the numeric id.
export const toPublicUser = (user: User) => ({
  pid: user.pid,
  name: user.name,
  email: user.email,
  role: user.role,
  isEmailVerified: user.isEmailVerified,
  createdAt: user.createdAt,
});

export const emailTaken = () =>
  new AppError(409, "EMAIL_TAKEN", "Email is already registered");

export const register = async (
  data: { name: string; email: string; password: string },
  client: ClientInfo,
) => {
  if (await findUserByEmail(data.email)) throw emailTaken();

  let user: User;

  try {
    user = await createUser({
      ...data,
      password: await hashPassword(data.password),
    });
  } catch (error) {
    // Two sign-ups with one email at the same moment.
    if (duplicateKey(error) === "users_email_unique") throw emailTaken();
    throw error;
  }

  return { user: toPublicUser(user), tokens: await startSession(user, client) };
};

export const login = async (
  data: { email: string; password: string },
  client: ClientInfo,
) => {
  const found = await findUserByEmailWithPassword(data.email);
  const matches = await bcrypt.compare(data.password, found?.password ?? DUMMY_HASH);

  if (!found || !matches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Wrong email or password");
  }

  // Said only to someone who knows the password.
  if (found.status === "disabled") {
    throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled");
  }

  return { user: toPublicUser(found), tokens: await startSession(found, client) };
};

export const getCurrentUser = async (userPid: string) => {
  const user = await findUserByPid(userPid);

  if (!user) {
    throw new AppError(401, "SESSION_ENDED", "User no longer exists", "login");
  }

  return toPublicUser(user);
};

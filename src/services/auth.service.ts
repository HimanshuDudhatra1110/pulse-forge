import bcrypt from "bcryptjs";

import AppError from "../errors/AppError.js";
import {
  createUser,
  findUserByEmailWithPassword,
  findUserById,
  userExistByEmail,
} from "../repositories/user.repository.js";
import {
  createSession,
  generateSessionId,
  getSession,
  revokeSession,
  rotateSession,
} from "./session.service.js";
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  verifyRefreshToken,
} from "./token.service.js";

interface RequestMetadata {
  userAgent?: string;
  ipAddress?: string;
}

const REFRESH_TOKEN_DURATION = 15 * 24 * 60 * 60 * 1000;

export const register = async (
  data: {
    name: string;
    email: string;
    password: string;
  },
  metadata: RequestMetadata,
) => {
  const email = data.email;

  const existingUser = await userExistByEmail(email);

  if (existingUser) {
    throw new AppError("Email is already registered", 409);
  }

  const hashedPassword = await bcrypt.hash(data.password, 10);

  const user = await createUser({
    name: data.name,
    email,
    password: hashedPassword,
  });

  const sessionId = generateSessionId();

  const accessToken = generateAccessToken({
    userId: user.id,
    role: user.role,
  });

  const refreshToken = generateRefreshToken({
    userId: user.id,
    sid: sessionId,
  });

  const hashedRefreshToken = hashRefreshToken(refreshToken);

  await createSession({
    id: sessionId,
    user: user.id,
    hashedToken: hashedRefreshToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_DURATION),
    userAgent: metadata.userAgent ?? "",
    ipAddress: metadata.ipAddress ?? "",
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
    accessToken,
    refreshToken,
  };
};

export const login = async (
  data: {
    email: string;
    password: string;
  },
  metadata: RequestMetadata,
) => {
  const email = data.email;

  const user = await findUserByEmailWithPassword(email);

  if (!user) {
    throw new AppError("Invalid credentials", 401);
  }

  const passwordMatches = await bcrypt.compare(data.password, user.password);

  if (!passwordMatches) {
    throw new AppError("Invalid credentials", 401);
  }

  const sessionId = generateSessionId();

  const accessToken = generateAccessToken({
    userId: user.id,
    role: user.role,
  });

  const refreshToken = generateRefreshToken({
    userId: user.id,
    sid: sessionId,
  });

  const hashedRefreshToken = hashRefreshToken(refreshToken);

  await createSession({
    id: sessionId,
    user: user.id,
    hashedToken: hashedRefreshToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_DURATION),
    userAgent: metadata.userAgent || "",
    ipAddress: metadata.ipAddress || "",
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
    accessToken,
    refreshToken,
  };
};

export const refresh = async (refreshToken: string) => {
  let payload;

  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  const session = await getSession(payload.sid);

  if (session?.user?.toString() !== payload.userId) {
    throw new AppError("Invalid refresh session", 401);
  }

  const incomingHash = hashRefreshToken(refreshToken);

  if (incomingHash !== session.hashedToken) {
    // Refresh-token reuse detected.
    await revokeSession(payload.sid);

    throw new AppError("Invalid refresh token", 401);
  }

  const user = await findUserById(payload.userId);

  if (!user) {
    await revokeSession(payload.sid);

    throw new AppError("User no longer exists", 401);
  }

  const newRefreshToken = generateRefreshToken({
    userId: user.id,
    sid: payload.sid,
  });

  const newAccessToken = generateAccessToken({
    userId: user.id,
    role: user.role,
  });

  const newHashedRefreshToken = hashRefreshToken(newRefreshToken);

  await rotateSession(
    payload.sid,
    newHashedRefreshToken,
    new Date(Date.now() + REFRESH_TOKEN_DURATION),
  );

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

export const getCurrentUser = async (userId: string) => {
  const user = await findUserById(userId);

  if (!user) {
    throw new AppError("User no longer exists", 401);
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
  };
};

export const logout = async (refreshToken?: string) => {
  if (!refreshToken) {
    return;
  }

  try {
    const payload = verifyRefreshToken(refreshToken);

    await revokeSession(payload.sid);
  } catch (error) {
    console.error("Error in logout : ", error);
    // Logout should be idempotent.
  }
};

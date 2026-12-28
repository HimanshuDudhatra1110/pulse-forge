import { randomUUID } from "node:crypto";
import AppError from "../errors/AppError.js";
import {
  createRefreshSession,
  deleteAllRefreshSessionByUser,
  deleteExpiredRefreshSessions,
  deleteRefreshSessionById,
  findRefreshSessionById,
  updateRefreshSession,
} from "../repositories/refresh-session.repository.js";

interface CreateSessionData {
  id: string;
  user: string;
  hashedToken: string;
  expiresAt: Date;
  userAgent?: string;
  ipAddress?: string;
}

export const generateSessionId = () => {
  return randomUUID();
};

export const createSession = (data: CreateSessionData) => {
  return createRefreshSession(data);
};

export const getSession = async (sessionId: string) => {
  const session = await findRefreshSessionById(sessionId);

  if (!session) {
    throw new AppError("Refresh session not found", 401);
  }

  return session;
};

export const rotateSession = async (
  sessionId: string,
  hashedToken: string,
  expiresAt: Date,
) => {
  const updated = await updateRefreshSession(sessionId, {
    hashedToken,
    expiresAt,
  });

  if (!updated) {
    throw new AppError("Refresh session not found", 401);
  }
};

export const revokeSession = (sessionId: string) => {
  return deleteRefreshSessionById(sessionId);
};

export const revokeAllSessions = (userId: string) => {
  return deleteAllRefreshSessionByUser(userId);
};

export const purgeExpiredSessions = () => {
  return deleteExpiredRefreshSessions();
};

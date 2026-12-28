import { Types } from "mongoose";
import AppError from "../errors/AppError.js";
import { RefreshSessionType } from "../models/refreshSession.model.js";
import {
  createRefreshSession,
  deleteAllRefreshSessionByUser,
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
  return new Types.ObjectId().toString();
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
  const session = await updateRefreshSession(sessionId, {
    hashedToken,
    expiresAt,
  });

  if (!session) {
    throw new AppError("Refresh session not found", 401);
  }

  return session;
};

export const revokeSession = (sessionId: string) => {
  return deleteRefreshSessionById(sessionId);
};

export const revokeAllSessions = (userId: string) => {
  return deleteAllRefreshSessionByUser(userId);
};

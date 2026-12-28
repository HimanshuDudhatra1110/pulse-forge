import { and, eq, gt, lte } from "drizzle-orm";

import { db } from "../config/database.js";
import { refreshSessions } from "../models/refreshSession.model.js";

interface CreateRefreshSessionData {
  id: string;
  user: string;
  hashedToken: string;
  expiresAt: Date;
  userAgent?: string;
  ipAddress?: string;
}

export const createRefreshSession = async (data: CreateRefreshSessionData) => {
  await db.insert(refreshSessions).values({
    id: data.id,
    userId: data.user,
    hashedToken: data.hashedToken,
    expiresAt: data.expiresAt,
    // Clients control these, so trim them to the column size.
    userAgent: (data.userAgent ?? "").slice(0, 512),
    ipAddress: (data.ipAddress ?? "").slice(0, 64),
  });
};

// An expired session is treated as gone, even before it has been deleted.
export const findRefreshSessionById = async (id: string) => {
  const [session] = await db
    .select()
    .from(refreshSessions)
    .where(
      and(
        eq(refreshSessions.id, id),
        gt(refreshSessions.expiresAt, new Date()),
      ),
    );

  return session;
};

export const deleteRefreshSessionById = async (id: string) => {
  await db.delete(refreshSessions).where(eq(refreshSessions.id, id));
};

export const deleteAllRefreshSessionByUser = async (userId: string) => {
  await db.delete(refreshSessions).where(eq(refreshSessions.userId, userId));
};

export const deleteExpiredRefreshSessions = async () => {
  await db
    .delete(refreshSessions)
    .where(lte(refreshSessions.expiresAt, new Date()));
};

export const updateRefreshSession = async (
  sessionId: string,
  data: {
    hashedToken: string;
    expiresAt: Date;
  },
) => {
  const [result] = await db
    .update(refreshSessions)
    .set(data)
    .where(eq(refreshSessions.id, sessionId));

  return result.affectedRows > 0;
};

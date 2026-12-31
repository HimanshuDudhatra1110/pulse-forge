import { and, count, desc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { db } from "../config/database.js";
import { devices } from "../models/device.model.js";
import { sessions } from "../models/session.model.js";
import { users } from "../models/user.model.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, SESSION_PID_LENGTH } from "../utils/pid.js";

interface NewSession {
  userId: number;
  deviceId: number;
  refreshTokenId: string;
  ipAddress: string;
  expiresAt: Date;
}

const isActive = () =>
  and(isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date()));

export const createSession = ({ ipAddress, ...data }: NewSession) =>
  insertWithPid(SESSION_PID_LENGTH, (pid) =>
    db.insert(sessions).values({
      ...data,
      pid,
      signInIp: ipAddress,
      lastIp: ipAddress,
      lastUsedAt: new Date(),
    }),
  );

export const findActiveSession = async (pid: string) => {
  const [session] = await db
    .select({
      id: sessions.id,
      deviceId: sessions.deviceId,
      refreshTokenId: sessions.refreshTokenId,
      userPid: users.pid,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.pid, pid), isActive()));

  return session;
};

export const listActiveSessions = (
  userId: number,
  window?: Window,
  firstPid?: string,
) => {
  const query = db
    .select({
      pid: sessions.pid,
      signInIp: sessions.signInIp,
      lastIp: sessions.lastIp,
      createdAt: sessions.createdAt,
      lastUsedAt: sessions.lastUsedAt,
      expiresAt: sessions.expiresAt,
      device: {
        pid: devices.pid,
        browser: devices.browser,
        os: devices.os,
        type: devices.type,
      },
    })
    .from(sessions)
    .innerJoin(devices, eq(devices.id, sessions.deviceId))
    .where(and(eq(sessions.userId, userId), isActive()))
    .orderBy(
      ...(firstPid ? [desc(eq(sessions.pid, firstPid))] : []),
      desc(sessions.lastUsedAt),
      desc(sessions.id),
    )
    .$dynamic();

  return window ? query.limit(window.limit).offset(window.offset) : query;
};

export const countActiveSessions = async (userId: number) => {
  const [row] = await db
    .select({ total: count() })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isActive()));

  return row?.total ?? 0;
};

export const listActiveSessionPidsForDevice = async (
  userId: number,
  deviceId: number,
) => {
  const rows = await db
    .select({ pid: sessions.pid })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.deviceId, deviceId), isActive()));

  return rows.map((row) => row.pid);
};

export const touchSession = async (id: number, lastIp: string) => {
  await db
    .update(sessions)
    .set({ lastIp, lastUsedAt: new Date() })
    .where(eq(sessions.id, id));
};

// Returns false if there is no such active session. Passing a userId limits
// this to that user's own sessions.
export const markSessionRevoked = async (pid: string, userId?: number) => {
  const [result] = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.pid, pid),
        isNull(sessions.revokedAt),
        userId === undefined ? undefined : eq(sessions.userId, userId),
      ),
    );

  return result.affectedRows > 0;
};

export const listSessionsRevokedSince = async (since: Date) =>
  db
    .select({ pid: sessions.pid, revokedAt: sessions.revokedAt })
    .from(sessions)
    .where(gt(sessions.revokedAt, since));

export const deleteDeadSessions = async (revokedBefore: Date) => {
  await db
    .delete(sessions)
    .where(
      or(lte(sessions.expiresAt, new Date()), lte(sessions.revokedAt, revokedBefore)),
    );
};

import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import { saveDevice, updateDevice } from "../repositories/device.repository.js";
import {
  countActiveSessions,
  createSession,
  deleteDeadSessions,
  findActiveSession,
  listActiveSessionPidsForDevice,
  listActiveSessions,
  markSessionRevoked,
  touchSession,
} from "../repositories/session.repository.js";
import { findUserByPid } from "../repositories/user.repository.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import type { ClientInfo } from "../utils/request.js";
import { describeDevice, hashDeviceKey, resolveDeviceKey } from "./device.service.js";
import { forgetExpiredRevocations, rememberRevoked } from "./revocation.service.js";
import {
  type AuthContext,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "./token.service.js";

const signInAgain = (code: "REFRESH_TOKEN_INVALID" | "SESSION_ENDED") =>
  new AppError(401, code, "Your session has ended. Please sign in again.", "login");

const revoke = async (sessionPid: string, userId?: number) => {
  const revoked = await markSessionRevoked(sessionPid, userId);
  if (revoked) rememberRevoked(sessionPid);
  return revoked;
};

export const startSession = async (
  user: { id: number; pid: string },
  client: ClientInfo,
) => {
  const deviceKey = resolveDeviceKey(client.deviceKey);
  const deviceId = await saveDevice(
    user.id,
    hashDeviceKey(deviceKey),
    describeDevice(client),
  );

  // Signing in again on a device replaces its earlier session.
  for (const sessionPid of await listActiveSessionPidsForDevice(user.id, deviceId)) {
    await revoke(sessionPid);
  }

  const tokenId = randomUUID();
  const sessionPid = await createSession({
    userId: user.id,
    deviceId,
    refreshTokenId: tokenId,
    ipAddress: client.ipAddress,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN * 1000),
  });

  const auth = { userPid: user.pid, sessionPid };

  return {
    accessToken: signAccessToken(auth),
    refreshToken: signRefreshToken(auth, tokenId),
    deviceKey,
  };
};

// Gives a new access token. The refresh token and its end date stay the same.
export const refreshAccess = async (refreshToken: string, client: ClientInfo) => {
  let claims: ReturnType<typeof verifyRefreshToken>;

  try {
    claims = verifyRefreshToken(refreshToken);
  } catch {
    throw signInAgain("REFRESH_TOKEN_INVALID");
  }

  const session = await findActiveSession(claims.sessionPid);

  if (
    !session ||
    session.userPid !== claims.userPid ||
    session.refreshTokenId !== claims.tokenId
  ) {
    throw signInAgain("SESSION_ENDED");
  }

  await touchSession(session.id, client.ipAddress);
  await updateDevice(session.deviceId, describeDevice(client));

  return signAccessToken({ userPid: claims.userPid, sessionPid: claims.sessionPid });
};

const readToken = (token: string | undefined, verify: (token: string) => AuthContext) => {
  if (!token) return undefined;

  try {
    return verify(token);
  } catch {
    return undefined;
  }
};

// Ends whichever session the request's tokens belong to. Doing it twice is fine.
export const signOut = async (tokens: {
  refreshToken: string | undefined;
  accessToken: string | undefined;
}) => {
  const auth =
    readToken(tokens.refreshToken, verifyRefreshToken) ??
    readToken(tokens.accessToken, verifyAccessToken);

  if (auth) await revoke(auth.sessionPid);
};

const requireUser = async (userPid: string) => {
  const user = await findUserByPid(userPid);
  if (!user) throw signInAgain("SESSION_ENDED");
  return user;
};

export const getSessions = async ({ userPid, sessionPid }: AuthContext, page: Page) => {
  const user = await requireUser(userPid);
  // This device comes first, so it is always on the first page.
  const sessions = await listActiveSessions(user.id, toWindow(page), sessionPid);

  return {
    sessions: sessions.map((session) => ({
      ...session,
      current: session.pid === sessionPid,
    })),
    ...pageMeta(await countActiveSessions(user.id), page),
  };
};

export const endSession = async ({ userPid }: AuthContext, sessionPid: string) => {
  const user = await requireUser(userPid);

  if (!(await revoke(sessionPid, user.id))) {
    throw new AppError(404, "NOT_FOUND", "Session not found");
  }
};

export const endAllSessions = async (userId: number, exceptPid?: string) => {
  for (const session of await listActiveSessions(userId)) {
    if (session.pid !== exceptPid) await revoke(session.pid, userId);
  }
};

export const endOtherSessions = async ({ userPid, sessionPid }: AuthContext) => {
  const user = await requireUser(userPid);
  await endAllSessions(user.id, sessionPid);
};

export const cleanUpSessions = async () => {
  forgetExpiredRevocations();
  // A revoked row is only needed while an access token for it could be alive.
  await deleteDeadSessions(new Date(Date.now() - env.ACCESS_TOKEN_EXPIRES_IN * 1000));
};

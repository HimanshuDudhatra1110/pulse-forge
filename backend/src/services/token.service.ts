import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

export interface AuthContext {
  userPid: string;
  sessionPid: string;
}

// Tokens carry pids only: a token leaves the backend, so no numeric ids.
const sign = (
  { userPid, sessionPid }: AuthContext,
  secret: string,
  expiresIn: number,
  tokenId: string,
) =>
  jwt.sign({ sid: sessionPid }, secret, {
    subject: userPid,
    expiresIn,
    jwtid: tokenId,
  });

const verify = (token: string, secret: string) => {
  const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.sid !== "string" ||
    typeof payload.jti !== "string"
  ) {
    throw new jwt.JsonWebTokenError("Unexpected token contents");
  }

  return { userPid: payload.sub, sessionPid: payload.sid, tokenId: payload.jti };
};

export const signAccessToken = (auth: AuthContext) =>
  sign(auth, env.JWT_ACCESS_SECRET, env.ACCESS_TOKEN_EXPIRES_IN, randomUUID());

export const signRefreshToken = (auth: AuthContext, tokenId: string) =>
  sign(auth, env.JWT_REFRESH_SECRET, env.REFRESH_TOKEN_EXPIRES_IN, tokenId);

export const verifyAccessToken = (token: string) => verify(token, env.JWT_ACCESS_SECRET);

export const verifyRefreshToken = (token: string) =>
  verify(token, env.JWT_REFRESH_SECRET);

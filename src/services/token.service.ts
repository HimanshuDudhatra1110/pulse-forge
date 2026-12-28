import crypto from "crypto";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { StringValue } from "ms";

export interface AccessTokenPayload {
  userId: string;
  role: "USER" | "ADMIN";
}

interface RefreshTokenPayload {
  userId: string;
  sid: string;
}

// The random jwtid keeps two tokens signed in the same second from being
// identical, which would leave the old refresh token valid after rotation.
export const generateAccessToken = (payload: AccessTokenPayload): string => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN as StringValue,
    jwtid: crypto.randomUUID(),
  });
};

export const generateRefreshToken = (payload: RefreshTokenPayload): string => {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as StringValue,
    jwtid: crypto.randomUUID(),
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
};

export const hashRefreshToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

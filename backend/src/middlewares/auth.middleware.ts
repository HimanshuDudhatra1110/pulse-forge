import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

import AppError from "../errors/AppError.js";
import { isRevoked } from "../services/revocation.service.js";
import { verifyAccessToken } from "../services/token.service.js";
import { ACCESS_COOKIE } from "../utils/cookies.js";

const readAccessToken = (token: string) => {
  try {
    return verifyAccessToken(token);
  } catch (error) {
    const expired = error instanceof jwt.TokenExpiredError;

    throw new AppError(
      401,
      expired ? "ACCESS_TOKEN_EXPIRED" : "ACCESS_TOKEN_INVALID",
      expired ? "Access token has expired" : "Access token is not valid",
      "refresh",
    );
  }
};

// No database query: the token is checked by signature, and logged-out sessions
// are looked up in memory.
const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const token = req.cookies?.[ACCESS_COOKIE];

  if (!token) {
    throw new AppError(401, "ACCESS_TOKEN_MISSING", "Access token is missing", "refresh");
  }

  const { userPid, sessionPid } = readAccessToken(token);

  if (isRevoked(sessionPid)) {
    throw new AppError(401, "SESSION_ENDED", "This session was logged out", "login");
  }

  req.auth = { userPid, sessionPid };
  next();
};

export default authenticate;

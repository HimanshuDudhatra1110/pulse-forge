import { rateLimit } from "express-rate-limit";

import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import { getAuth } from "../utils/request.js";

// One counter per limiter and IP address. It lives in this process's memory.
export const authRateLimit = (options: { skipSuccessfulRequests: boolean }) =>
  rateLimit({
    ...options,
    windowMs: 15 * 60 * 1000,
    limit: env.AUTH_RATE_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new AppError(
          429,
          "RATE_LIMITED",
          "Too many attempts. Try again in a few minutes.",
        ),
      ),
  });

// Adding people can send email to any address, so each account has a limit.
export const inviteRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => getAuth(req).userPid,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, "RATE_LIMITED", "Too many invitations. Try again later.")),
});

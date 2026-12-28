import type { Request } from "express";
import AppError from "../errors/AppError.js";
import { DEVICE_COOKIE } from "./cookies.js";

export interface ClientInfo {
  userAgent: string;
  ipAddress: string;
  deviceKey: string | undefined;
}

// Both strings are controlled by the client, so trim them to the column sizes.
export const getClientInfo = (req: Request): ClientInfo => ({
  userAgent: (req.get("user-agent") ?? "").slice(0, 512),
  // Without the prefix Node puts on IPv4 addresses.
  ipAddress: (req.ip ?? "").replace(/^::ffff:/, "").slice(0, 64),
  deviceKey: req.cookies?.[DEVICE_COOKIE],
});

// For controllers behind the authenticate middleware.
export const getAuth = (req: Request) => {
  if (!req.auth) {
    throw new AppError(401, "ACCESS_TOKEN_MISSING", "Authentication required", "refresh");
  }

  return req.auth;
};

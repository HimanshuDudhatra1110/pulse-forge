import { Response } from "express";

import { env } from "../config/env.js";

const ACCESS_COOKIE = "accessToken";
const REFRESH_COOKIE = "refreshToken";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
};

export const setAccessCookie = (res: Response, token: string) => {
  res.cookie(ACCESS_COOKIE, token, {
    ...cookieOptions,
    maxAge: 60 * 60 * 1000,
  });
};

export const setRefreshCookie = (res: Response, token: string) => {
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions,
    maxAge: 15 * 24 * 60 * 60 * 1000,
  });
};

export const clearAuthCookies = (res: Response) => {
  res.clearCookie(ACCESS_COOKIE, cookieOptions);

  res.clearCookie(REFRESH_COOKIE, cookieOptions);
};

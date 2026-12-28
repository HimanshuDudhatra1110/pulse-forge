import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

export const ACCESS_COOKIE = "accessToken";
export const REFRESH_COOKIE = "refreshToken";
export const DEVICE_COOKIE = "deviceId";

const base: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
};

// The access token goes with every API call. The refresh token and the device
// id go only to the auth routes.
const access: CookieOptions = { ...base, path: "/api" };
const authOnly: CookieOptions = { ...base, path: "/api/auth" };

// Browsers keep a cookie for at most 400 days.
const DEVICE_MAX_AGE = 400 * 24 * 60 * 60 * 1000;

export const setAccessCookie = (res: Response, token: string) => {
  res.cookie(ACCESS_COOKIE, token, {
    ...access,
    maxAge: env.ACCESS_TOKEN_EXPIRES_IN * 1000,
  });
};

export const setRefreshCookie = (res: Response, token: string) => {
  res.cookie(REFRESH_COOKIE, token, {
    ...authOnly,
    maxAge: env.REFRESH_TOKEN_EXPIRES_IN * 1000,
  });
};

export const setDeviceCookie = (res: Response, deviceKey: string) => {
  res.cookie(DEVICE_COOKIE, deviceKey, { ...authOnly, maxAge: DEVICE_MAX_AGE });
};

// The device cookie stays, so the same browser is recognised next time.
export const clearAuthCookies = (res: Response) => {
  res.clearCookie(ACCESS_COOKIE, access);
  res.clearCookie(REFRESH_COOKIE, authOnly);
};

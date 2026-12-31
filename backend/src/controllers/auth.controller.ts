import type { Request, Response } from "express";

import AppError from "../errors/AppError.js";
import {
  changePassword,
  getCurrentUser,
  login,
  register,
} from "../services/auth.service.js";
import { refreshAccess, signOut } from "../services/session.service.js";
import {
  ACCESS_COOKIE,
  clearAuthCookies,
  REFRESH_COOKIE,
  setAccessCookie,
  setDeviceCookie,
  setRefreshCookie,
} from "../utils/cookies.js";
import { getAuth, getClientInfo } from "../utils/request.js";

const setSignInCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string; deviceKey: string },
) => {
  setAccessCookie(res, tokens.accessToken);
  setRefreshCookie(res, tokens.refreshToken);
  setDeviceCookie(res, tokens.deviceKey);
};

export const registerController = async (req: Request, res: Response) => {
  const { user, tokens } = await register(req.body, getClientInfo(req));

  setSignInCookies(res, tokens);
  res.status(201).json({ user });
};

export const loginController = async (req: Request, res: Response) => {
  const { user, tokens } = await login(req.body, getClientInfo(req));

  setSignInCookies(res, tokens);
  res.json({ user });
};

export const refreshController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE];

  if (!refreshToken) {
    throw new AppError(401, "REFRESH_TOKEN_INVALID", "Please sign in again.", "login");
  }

  try {
    setAccessCookie(res, await refreshAccess(refreshToken, getClientInfo(req)));
  } catch (error) {
    // Cookies that can never work again are removed.
    if (error instanceof AppError && error.action === "login") clearAuthCookies(res);
    throw error;
  }

  res.json({ message: "Token refreshed" });
};

export const logoutController = async (req: Request, res: Response) => {
  await signOut({
    refreshToken: req.cookies?.[REFRESH_COOKIE],
    accessToken: req.cookies?.[ACCESS_COOKIE],
  });

  clearAuthCookies(res);
  res.json({ message: "Logged out" });
};

export const meController = async (req: Request, res: Response) => {
  res.json({ user: await getCurrentUser(getAuth(req).userPid) });
};

export const changePasswordController = async (req: Request, res: Response) => {
  await changePassword(getAuth(req), req.body);
  res.json({ message: "Password changed" });
};

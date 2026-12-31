import type { Request, Response } from "express";

import AppError from "../errors/AppError.js";
import { requestLink, resetPassword, verifyEmail } from "../services/account.service.js";
import {
  changePassword,
  getCurrentUser,
  login,
  register,
} from "../services/auth.service.js";
import { lookUpInvitation } from "../services/invitation.service.js";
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

  if (tokens) setSignInCookies(res, tokens);
  res.status(201).json(tokens ? { user } : { user: null, verify: true });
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

// The same answer whether or not the address has an account.
const linkController =
  (kind: "verify" | "reset") => async (req: Request, res: Response) => {
    requestLink(req.body.email, kind).catch((error) =>
      console.error(`Sending a ${kind} email failed.`, error),
    );
    res.json({ message: "If that address has an account, an email is on its way" });
  };

export const forgotPasswordController = linkController("reset");
export const resendVerificationController = linkController("verify");

export const resetPasswordController = async (req: Request, res: Response) => {
  await resetPassword(req.body.token, req.body.password);
  res.json({ message: "Password changed" });
};

export const invitationController = async (req: Request, res: Response) => {
  res.json({ invitation: await lookUpInvitation(req.body.token) });
};

export const verifyEmailController = async (req: Request, res: Response) => {
  await verifyEmail(req.body.token);
  res.json({ message: "Email confirmed" });
};

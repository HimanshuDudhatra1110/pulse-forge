import { Request, Response } from "express";
import {
  getCurrentUser,
  login,
  logout,
  refresh,
  register,
} from "../services/auth.service.js";
import {
  clearAuthCookies,
  setAccessCookie,
  setRefreshCookie,
} from "../services/cookie.service.js";
import AppError from "../errors/AppError.js";

export const registerController = async (req: Request, res: Response) => {
  const result = await register(req.body, {
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAccessCookie(res, result.accessToken);

  setRefreshCookie(res, result.refreshToken);

  return res.status(201).json({
    message: "User created successfully",
    user: result.user,
  });
};

export const loginController = async (req: Request, res: Response) => {
  const result = await login(req.body, {
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAccessCookie(res, result.accessToken);

  setRefreshCookie(res, result.refreshToken);

  return res.status(200).json({
    message: "Login successful",
    user: result.user,
  });
};

export const refreshController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;

  if (!refreshToken) {
    throw new AppError("Refresh token is required", 401);
  }

  const result = await refresh(refreshToken);

  setAccessCookie(res, result.accessToken);

  setRefreshCookie(res, result.refreshToken);

  return res.status(200).json({
    message: "Token refreshed successfully",
  });
};

export const logoutController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;

  await logout(refreshToken);

  clearAuthCookies(res);

  return res.status(200).json({
    message: "Logout successful",
  });
};

export const meController = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const user = await getCurrentUser(req.user.userId);

  return res.status(200).json({
    user,
  });
};

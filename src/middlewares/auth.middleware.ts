import { NextFunction, Request, Response } from "express";
import AppError from "../errors/AppError.js";
import { verifyAccessToken } from "../services/token.service.js";

const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const accessToken = req.cookies?.accessToken;

  if (!accessToken) {
    return next(new AppError("Authentication required", 401));
  }

  try {
    req.user = verifyAccessToken(accessToken);
  } catch {
    return next(new AppError("Invalid or expired access token", 401));
  }

  next();
};

export default authenticate;

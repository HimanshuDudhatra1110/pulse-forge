import { NextFunction, Request, Response } from "express";
import AppError from "../errors/AppError.js";
import { ZodError } from "zod";

const errorMiddleware = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.error(err);

  const isDevelopment = process.env.NODE_ENV === "development";

  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Validation failed",
      errors: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      ...(isDevelopment && {
        stack: err.stack,
      }),
    });
  }

  return res.status(500).json({
    message: isDevelopment ? err.message : "Internal Server Error",
    ...(isDevelopment && {
      stack: err.stack,
    }),
  });
};

export default errorMiddleware;

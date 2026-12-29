import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import AppError from "../errors/AppError.js";

// Every error leaves in one shape: { message, code, action?, errors? }.
const errorMiddleware = (
  err: Error,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  // Too late to answer; Express closes the connection.
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Validation failed",
      code: "VALIDATION_FAILED",
      errors: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      code: err.code,
      ...(err.action && { action: err.action }),
    });
  }

  // Express's own errors, such as a body that is not valid JSON.
  const { status } = err as { status?: number };

  if (status && status >= 400 && status < 500) {
    return res.status(status).json({ message: "Invalid request", code: "BAD_REQUEST" });
  }

  // The cause of a database error leaves out the query parameters.
  console.error(err.cause ?? err);

  return res.status(500).json({ message: "Internal Server Error", code: "INTERNAL" });
};

export default errorMiddleware;

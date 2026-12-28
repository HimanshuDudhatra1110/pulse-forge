import type { Request } from "express";
import AppError from "../errors/AppError.js";

const notFoundMiddleware = (req: Request) => {
  throw new AppError(404, "NOT_FOUND", `Route ${req.originalUrl} not found`);
};

export default notFoundMiddleware;

import type { Response, NextFunction } from "express";
import { audit } from "../db/index.js";
import { ValidationError } from "../utils/validate.js";

export function errorHandler(
  err: unknown,
  req: any,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof Error) {
    const status = (err as any).statusCode ?? 500;
    if (status >= 500) {
      console.error(`[error] ${req.method} ${req.path}:`, err.message);
      audit(null, "SERVER_ERROR", { path: req.path, method: req.method, message: err.message });
    }
    res.status(status).json({ error: err.message });
    return;
  }
  console.error(`[error] unknown error:`, err);
  res.status(500).json({ error: "An unexpected error occurred" });
}
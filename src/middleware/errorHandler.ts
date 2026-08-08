import { NextFunction, Request, RequestHandler, Response } from "express";
import { logger } from "../logger";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Wraps an async route handler so rejections reach the error middleware. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(404, `Not found: ${req.method} ${req.path}`));
}

/** Client errors thrown by middleware (e.g. express.json parse failures) carry a status. */
function statusOf(err: unknown): number {
  if (err instanceof HttpError) {
    return err.status;
  }
  if (err instanceof Error) {
    const status = (err as Partial<{ status: unknown; statusCode: unknown }>).status;
    const statusCode = (err as Partial<{ statusCode: unknown }>).statusCode;
    const candidate = typeof status === "number" ? status : statusCode;
    if (typeof candidate === "number" && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }
  return 500;
}

/** Centralized error handler — must be registered last. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const status = statusOf(err);
  const message = err instanceof Error ? err.message : "Internal server error";

  logger.error(`${status} ${message}`);

  res.status(status).json({
    error: { status, message: status === 500 ? "Internal server error" : message },
  });
}

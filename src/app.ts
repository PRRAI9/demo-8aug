import express, { Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import path from "path";
import { evaluateExpression } from "./evaluator";
import { errorHandler, HttpError, notFoundHandler } from "./middleware/errorHandler";

export interface AppOptions {
  /** Overridable so tests can exercise the limiter without 100 requests. */
  rateLimit?: {
    windowMs?: number;
    limit?: number;
  };
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "10kb" }));

  const apiLimiter = rateLimit({
    windowMs: options.rateLimit?.windowMs ?? 15 * 60 * 1000,
    limit: options.rateLimit?.limit ?? 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new HttpError(429, "Too many requests, please try again later"));
    },
  });
  app.use("/api", apiLimiter);

  app.use(express.static(path.join(__dirname, "..", "public")));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/calculate", (req, res) => {
    const expression: unknown = (req.body as Record<string, unknown> | undefined)?.expression;
    const result = evaluateExpression(expression);
    res.json({
      result,
      expression: (expression as string).trim(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

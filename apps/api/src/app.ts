import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { router } from "./routes/index.js";
export function createApp() {
  const webOrigin =
    process.env.WEB_ORIGIN ||
    (process.env.WEB_HOST
      ? `https://${process.env.WEB_HOST}`
      : "http://localhost:3000");
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: webOrigin,
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: 240,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );
  app.use(express.json({ limit: "3mb" }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.get("origin");
      if (origin && origin !== webOrigin)
        return res.status(403).json({ message: "Origin not allowed" });
      if (!req.is("application/json"))
        return res.status(415).json({ message: "JSON request required" });
    }
    next();
  });
  app.use("/api", router);
  app.use((_req, res) =>
    res.status(404).json({ message: "Endpoint not found" }),
  );
  app.use((error: any, _req: any, res: any, _next: any) => {
    const status =
      error instanceof ZodError || error instanceof SyntaxError
        ? 400
        : error.status === 413
          ? 413
          : error.code === 11000
            ? 409
            : 422;
    res.status(status).json({
      message:
        error instanceof ZodError
          ? error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; ")
          : status === 413
            ? "Upload exceeds 3 MB request limit"
            : error instanceof Error
              ? error.message
              : "Operation failed",
    });
  });
  return app;
}

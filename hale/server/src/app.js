import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import morgan from "morgan";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { clientDay } from "./middleware/clientDay.js";
import { apiLimiter } from "./middleware/rateLimits.js";
import { notFoundHandler, errorHandler } from "./middleware/error.js";

/** Builds the Express app (kept separate from index.js so tests can use it). */
export function createApp() {
  const app = express();
  const allowedOrigins = env.CLIENT_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean);

  app.set("trust proxy", env.TRUST_PROXY); // real client IPs behind Render / Netlify
  app.use(helmet()); // secure HTTP headers
  app.use(
    cors({
      // Only our front end may call the API from a browser (with cookies).
      origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
      credentials: true,
    }),
  );
  app.use(compression());
  if (env.NODE_ENV !== "test") app.use(morgan(env.NODE_ENV === "production" ? "tiny" : "dev"));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(clientDay);

  app.get("/", (_req, res) => res.json({ name: "Hale API", docs: "/api/health" }));
  app.use("/api", apiLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

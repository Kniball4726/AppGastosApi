import cors from "cors";
import express from "express";
import helmet from "helmet";
import type pino from "pino";
import type { AppConfig } from "./config/env.js";
import { createLogger } from "./config/logger.js";
import { isDatabaseReady } from "./config/database.js";
import { AppError } from "./errors/app-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestLogger } from "./middleware/request-logger.js";
import { sendData, sendError } from "./views/api-response.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createHouseholdRouter } from "./routes/household.routes.js";
import { createExpenseRouter } from "./routes/expense.routes.js";
import { createDeviceRouter } from "./routes/device.routes.js";

export function createApp(
  config: AppConfig,
  logger: pino.Logger = createLogger(config.nodeEnv),
) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxyHops);
  app.use(requestLogger(logger));
  app.use((request, response, next) => {
    if (config.nodeEnv === "production" && !request.secure) {
      sendError(response, 426, "HTTPS_REQUIRED", "Se requiere una conexión HTTPS.");
      return;
    }
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "ORIGIN_NOT_ALLOWED", "El origen no está permitido."));
      },
    }),
  );
  app.use(express.json({ limit: "32kb", strict: true }));

  app.get("/api/v1/health", (_request, response) => {
    const databaseReady = isDatabaseReady();
    return sendData(response, databaseReady ? 200 : 503, {
      status: databaseReady ? "ok" : "unavailable",
      services: { database: databaseReady ? "connected" : "unavailable" },
    });
  });

  app.use("/api/v1", createAuthRouter(config));
  app.use("/api/v1", createHouseholdRouter(config, logger));
  app.use("/api/v1", createExpenseRouter(config, logger));
  app.use("/api/v1", createDeviceRouter(config));

  app.use((_request, response) => {
    return sendError(response, 404, "NOT_FOUND", "La ruta solicitada no existe.");
  });
  app.use(errorHandler(logger));

  return app;
}

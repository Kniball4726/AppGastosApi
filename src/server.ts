import "dotenv/config";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { loadConfig } from "./config/env.js";
import { createLogger } from "./config/logger.js";

export async function startServer(): Promise<Server> {
  const config = loadConfig();
  const logger = createLogger(config.nodeEnv);
  await connectDatabase(config);

  const app = createApp(config, logger);
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port }, "AppGastos API listening");
  });

  const shutdown = (signal: string) => {
    server.close((error) => {
      if (error) {
        logger.error({ signal, errorName: error.name }, "HTTP server shutdown failed");
        process.exitCode = 1;
      }

      void disconnectDatabase().then(
        () => logger.info({ signal }, "Database connection closed"),
        (disconnectError: unknown) => {
          const errorName = disconnectError instanceof Error
            ? disconnectError.name
            : "UnknownError";
          logger.error({ signal, errorName }, "Database shutdown failed");
          process.exitCode = 1;
        },
      );
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  return server;
}

void startServer().catch((error: unknown) => {
  const logger = createLogger(process.env.NODE_ENV ?? "development");
  const errorName = error instanceof Error ? error.name : "UnknownError";
  logger.fatal({ errorName }, "AppGastos API failed to start");
  process.exitCode = 1;
});

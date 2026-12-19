import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import type pino from "pino";

export function requestLogger(logger: pino.Logger): RequestHandler {
  return (request, response, next) => {
    const requestId = randomUUID();
    response.locals.requestId = requestId;
    response.setHeader("x-request-id", requestId);
    const startedAt = Date.now();

    response.on("finish", () => {
      logger.info(
        {
          requestId,
          method: request.method,
          path: request.path,
          status: response.statusCode,
          durationMs: Date.now() - startedAt,
        },
        "HTTP request completed",
      );
    });

    next();
  };
}

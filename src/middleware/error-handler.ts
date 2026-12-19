import type { ErrorRequestHandler } from "express";
import { Error as MongooseError } from "mongoose";
import { ZodError } from "zod";
import type pino from "pino";
import { AppError } from "../errors/app-error.js";
import { sendError } from "../views/api-response.js";

export function errorHandler(logger: pino.Logger): ErrorRequestHandler {
  return (error: unknown, request, response, _next) => {
    const requestId = response.locals.requestId;

    if (error instanceof AppError) {
      return sendError(response, error.status, error.code, error.message);
    }

    if (error instanceof ZodError || error instanceof MongooseError.ValidationError) {
      return sendError(response, 400, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.");
    }

    if (error instanceof MongooseError.VersionError) {
      return sendError(response, 409, "RESOURCE_CHANGED", "El recurso cambió; vuelve a cargarlo.");
    }

    if (isDuplicateKeyError(error)) {
      return sendError(response, 409, "RESOURCE_CONFLICT", "El recurso ya existe.");
    }

    const errorName = error instanceof Error ? error.name : "UnknownError";
    logger.error({ requestId, method: request.method, errorName }, "Unhandled request error");
    return sendError(response, 500, "INTERNAL_ERROR", "Ocurrió un error interno.");
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

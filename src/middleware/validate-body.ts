import type { RequestHandler } from "express";
import type { z } from "zod";
import { AppError } from "../errors/app-error.js";

export function validateBody<TSchema extends z.ZodType>(schema: TSchema): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(new AppError(400, "VALIDATION_ERROR", "La solicitud contiene datos inválidos."));
      return;
    }
    request.body = result.data;
    next();
  };
}

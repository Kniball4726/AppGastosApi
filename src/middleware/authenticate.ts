import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { User } from "../models/user.model.js";
import type { AppConfig } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../services/token.service.js";
import { sendError } from "../views/api-response.js";

export function authenticate(config: AppConfig): RequestHandler {
  return async (request, response, next) => {
    const authorization = request.get("authorization");
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length)
      : undefined;
    if (!token) {
      sendError(response, 401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
      return;
    }

    let claims;
    try {
      claims = await verifyAccessToken(config, token);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(response, error.status, error.code, error.message);
        return;
      }
      sendError(response, 401, "INVALID_TOKEN", "El token no es válido o expiró.");
      return;
    }

    const user = await User.findById(claims.userId);
    if (!user || user.status !== "active") {
      sendError(response, 401, "INVALID_SESSION", "La sesión ya no está activa.");
      return;
    }

    request.auth = {
      userId: user._id,
      householdId: user.householdId,
      role: user.role,
    };
    next();
  };
}

export function requireAdmin(): RequestHandler {
  return (request, response, next) => {
    if (!request.auth) {
      next(new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación."));
      return;
    }
    if (request.auth.role !== "admin") {
      next(new AppError(403, "FORBIDDEN", "Se requieren permisos de administrador."));
      return;
    }
    next();
  };
}

export function authenticatedUserId(request: Express.Request): Types.ObjectId {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
  }
  return request.auth.userId;
}

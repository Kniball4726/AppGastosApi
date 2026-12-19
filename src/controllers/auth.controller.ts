import type { RequestHandler } from "express";
import { AppError } from "../errors/app-error.js";
import { AuthService } from "../services/auth.service.js";
import { authenticatedUserId } from "../middleware/authenticate.js";
import { presentUser } from "../views/presenters.js";
import { sendData } from "../views/api-response.js";

export function createAuthController(service: AuthService) {
  const register: RequestHandler = async (request, response) => {
    const result = await service.register(request.body);
    return sendData(response, 201, {
      user: presentUser(result.user),
      tokens: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: "Bearer",
        expiresIn: result.expiresIn,
      },
    });
  };

  const acceptInvitation: RequestHandler = async (request, response) => {
    const result = await service.acceptInvitation(request.body);
    return sendData(response, 201, {
      user: presentUser(result.user),
      tokens: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: "Bearer",
        expiresIn: result.expiresIn,
      },
    });
  };

  const login: RequestHandler = async (request, response) => {
    const result = await service.login(request.body);
    return sendData(response, 200, {
      user: presentUser(result.user),
      tokens: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: "Bearer",
        expiresIn: result.expiresIn,
      },
    });
  };

  const refresh: RequestHandler = async (request, response) => {
    const result = await service.refresh(request.body.refreshToken);
    return sendData(response, 200, {
      tokens: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        tokenType: "Bearer",
        expiresIn: result.expiresIn,
      },
    });
  };

  const logout: RequestHandler = async (request, response) => {
    if (!request.auth) {
      throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
    }
    await service.logout(request.body.refreshToken, request.auth.userId.toString());
    return sendData(response, 200, { loggedOut: true });
  };

  const me: RequestHandler = async (request, response) => {
    const user = await service.me(authenticatedUserId(request).toString());
    return sendData(response, 200, { user: presentUser(user) });
  };

  const sessions: RequestHandler = async (request, response) => {
    const items = await service.sessions(authenticatedUserId(request).toString());
    return sendData(response, 200, {
      sessions: items.map((session) => ({
        id: session._id.toString(),
        deviceId: session.deviceId,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        lastUsedAt: session.lastUsedAt,
      })),
    });
  };

  const revokeSession: RequestHandler = async (request, response) => {
    const sessionId = request.params.sessionId;
    if (typeof sessionId !== "string") {
      throw new AppError(400, "INVALID_SESSION_ID", "El identificador de sesión no es válido.");
    }
    await service.revokeSession(
      authenticatedUserId(request).toString(),
      sessionId,
    );
    return sendData(response, 200, { revoked: true });
  };

  return { register, acceptInvitation, login, refresh, logout, me, sessions, revokeSession };
}

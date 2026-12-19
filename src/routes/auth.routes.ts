import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { AppConfig } from "../config/env.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-body.js";
import { AuthService } from "../services/auth.service.js";
import { createAuthController } from "../controllers/auth.controller.js";

const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
  deviceId: z.string().trim().min(1).max(128),
}).strict();

const invitationSchema = registerSchema.extend({
  token: z.string().min(32).max(256),
}).omit({ email: true });

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
  deviceId: z.string().trim().min(1).max(128),
}).strict();

const refreshSchema = z.object({ refreshToken: z.string().min(1).max(4096) }).strict();
const logoutSchema = refreshSchema;

export function createAuthRouter(config: AppConfig) {
  const router = Router();
  const controller = createAuthController(new AuthService(config));
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  router.post("/auth/register", limiter, validateBody(registerSchema), controller.register);
  router.post(
    "/auth/invitations/accept",
    limiter,
    validateBody(invitationSchema),
    controller.acceptInvitation,
  );
  router.post("/auth/login", limiter, validateBody(loginSchema), controller.login);
  router.post("/auth/refresh", limiter, validateBody(refreshSchema), controller.refresh);
  router.post(
    "/auth/logout",
    authenticate(config),
    validateBody(logoutSchema),
    controller.logout,
  );
  router.get("/users/me", authenticate(config), controller.me);
  router.get("/sessions", authenticate(config), controller.sessions);
  router.delete("/sessions/:sessionId", authenticate(config), controller.revokeSession);
  return router;
}

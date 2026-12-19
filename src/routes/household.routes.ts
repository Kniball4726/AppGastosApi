import { Router } from "express";
import { z } from "zod";
import type pino from "pino";
import type { AppConfig } from "../config/env.js";
import { createLogger } from "../config/logger.js";
import { authenticate, requireAdmin } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-body.js";
import { HouseholdService } from "../services/household.service.js";
import { createHouseholdController } from "../controllers/household.controller.js";

const inviteSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
}).strict();

export function createHouseholdRouter(
  config: AppConfig,
  logger: pino.Logger = createLogger(config.nodeEnv),
) {
  const router = Router();
  const controller = createHouseholdController(new HouseholdService(config, logger));
  const auth = authenticate(config);
  router.get("/households/me", auth, controller.getCurrent);
  router.post(
    "/households/me/invitations",
    auth,
    requireAdmin(),
    validateBody(inviteSchema),
    controller.invite,
  );
  router.delete(
    "/households/me/members/:memberId",
    auth,
    requireAdmin(),
    controller.removeMember,
  );
  return router;
}

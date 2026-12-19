import { Router } from "express";
import { z } from "zod";
import type { AppConfig } from "../config/env.js";
import { createDeviceController } from "../controllers/device.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-body.js";

const deviceSchema = z.object({
  deviceId: z.string().trim().min(1).max(128),
  registrationToken: z.string().trim().min(1).max(4096),
  platform: z.enum(["android", "ios", "web"]),
}).strict();

export function createDeviceRouter(config: AppConfig) {
  const router = Router();
  const controller = createDeviceController();
  const auth = authenticate(config);
  router.put("/users/me/devices", auth, validateBody(deviceSchema), controller.register);
  router.delete("/users/me/devices/:deviceId", auth, controller.remove);
  return router;
}

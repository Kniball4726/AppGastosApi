import { Router } from "express";
import type pino from "pino";
import { z } from "zod";
import type { AppConfig } from "../config/env.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-body.js";
import { ExpenseService } from "../services/expense.service.js";
import { createExpenseController } from "../controllers/expense.controller.js";
import { expenseCurrencies } from "../models/expense.model.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const shareSchema = z.object({
  userId: objectId,
  amount: z.string().min(1).max(64),
}).strict();

const createExpenseSchema = z.object({
  payerId: objectId,
  participantIds: z.array(objectId).min(1).max(100),
  shares: z.array(shareSchema).optional(),
  description: z.string().trim().min(1).max(200),
  amount: z.string().min(1).max(64),
  currency: z.enum(expenseCurrencies),
  category: z.string().trim().min(1).max(80),
  spentAt: z.iso.datetime(),
  notes: z.string().trim().max(1000).optional(),
}).strict();

const updateExpenseSchema = z.object({
  payerId: objectId.optional(),
  participantIds: z.array(objectId).min(1).max(100).optional(),
  shares: z.array(shareSchema).optional(),
  description: z.string().trim().min(1).max(200).optional(),
  amount: z.string().min(1).max(64).optional(),
  currency: z.enum(expenseCurrencies).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  spentAt: z.iso.datetime().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
}).strict().refine((body) => Object.keys(body).length > 0, {
  message: "Se debe enviar al menos un campo para actualizar.",
});

export function createExpenseRouter(
  config: AppConfig,
  logger: pino.Logger,
) {
  const router = Router();
  const controller = createExpenseController(new ExpenseService(config, logger));
  const auth = authenticate(config);
  router.post("/expenses", auth, validateBody(createExpenseSchema), controller.create);
  router.get("/expenses", auth, controller.list);
  router.get("/expenses/:expenseId", auth, controller.get);
  router.patch(
    "/expenses/:expenseId",
    auth,
    validateBody(updateExpenseSchema),
    controller.update,
  );
  router.delete("/expenses/:expenseId", auth, controller.remove);
  router.post("/expenses/:expenseId/accept", auth, controller.accept);
  router.post("/expenses/:expenseId/reject", auth, controller.reject);
  return router;
}

import type { Request, RequestHandler } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { AppError } from "../errors/app-error.js";
import { ExpenseService } from "../services/expense.service.js";
import type { ExpenseActor } from "../services/expense.service.js";
import { presentExpense } from "../views/presenters.js";
import { sendData } from "../views/api-response.js";

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});

function actor(request: Request): ExpenseActor {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
  }
  return {
    userId: request.auth.userId.toString(),
    householdId: request.auth.householdId.toString(),
    role: request.auth.role,
  };
}

function expenseId(request: Request): string {
  const id = request.params.expenseId;
  if (typeof id !== "string" || !Types.ObjectId.isValid(id)) {
    throw new AppError(400, "INVALID_EXPENSE_ID", "El identificador del gasto no es válido.");
  }
  return id;
}

export function createExpenseController(service: ExpenseService) {
  const create: RequestHandler = async (request, response) => {
    const body = { ...request.body, spentAt: new Date(request.body.spentAt) };
    const result = await service.create(body, actor(request));
    return sendData(response, 201, {
      expense: presentExpense(result.expense),
      notification: result.notification,
    });
  };

  const list: RequestHandler = async (request, response) => {
    const query = listQuerySchema.safeParse(request.query);
    if (!query.success) {
      throw new AppError(400, "INVALID_QUERY", "Los parámetros de consulta no son válidos.");
    }
    const expenses = await service.list(actor(request), query.data.limit, query.data.offset);
    return sendData(response, 200, { expenses: expenses.map((expense) => presentExpense(expense)) });
  };

  const get: RequestHandler = async (request, response) => {
    const expense = await service.get(expenseId(request), actor(request));
    return sendData(response, 200, { expense: presentExpense(expense) });
  };

  const update: RequestHandler = async (request, response) => {
    const body = {
      ...request.body,
      ...(request.body.spentAt ? { spentAt: new Date(request.body.spentAt) } : {}),
    };
    const result = await service.update(expenseId(request), body, actor(request));
    return sendData(response, 200, {
      expense: presentExpense(result.expense),
      notification: result.notification,
    });
  };

  const remove: RequestHandler = async (request, response) => {
    await service.remove(expenseId(request), actor(request));
    return sendData(response, 200, { deleted: true });
  };

  const accept: RequestHandler = async (request, response) => {
    const result = await service.respond(expenseId(request), "accepted", actor(request));
    return sendData(response, 200, {
      expense: presentExpense(result.expense),
      notification: result.notification,
    });
  };

  const reject: RequestHandler = async (request, response) => {
    const result = await service.respond(expenseId(request), "rejected", actor(request));
    return sendData(response, 200, {
      expense: presentExpense(result.expense),
      notification: result.notification,
    });
  };

  return { create, list, get, update, remove, accept, reject };
}

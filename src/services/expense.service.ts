import { Types } from "mongoose";
import type pino from "pino";
import { AppError } from "../errors/app-error.js";
import type { AppConfig } from "../config/env.js";
import { createFcmSender } from "../integrations/push/fcm.service.js";
import { recordAuditEvent } from "../repositories/audit-log.repository.js";
import {
  createExpense,
  deleteExpense,
  findExpense,
  listExpenses,
  saveExpense,
  respondToExpense,
} from "../repositories/expense.repository.js";
import { findActiveUsersInHousehold, listFcmTokens } from "../repositories/user.repository.js";
import { buildParticipants } from "./money.service.js";
import type { ExpenseCurrency, ExpenseParticipantInput } from "./expense.types.js";

export interface ExpenseActor {
  userId: string;
  householdId: string;
  role: "admin" | "member";
}

export interface CreateExpenseInput {
  payerId: string;
  participantIds: string[];
  shares?: ExpenseParticipantInput[];
  description: string;
  amount: string;
  currency: ExpenseCurrency;
  category: string;
  spentAt: Date;
  notes?: string;
}

export interface UpdateExpenseInput extends Partial<Omit<CreateExpenseInput, "notes">> {
  notes?: string | null;
}

export class ExpenseService {
  private readonly pushSender;

  constructor(
    config: AppConfig,
    private readonly logger: pino.Logger,
  ) {
    this.pushSender = createFcmSender(config);
  }

  async create(input: CreateExpenseInput, actor: ExpenseActor) {
    const participants = await this.buildHouseholdParticipants(
      input.payerId,
      input.participantIds,
      input.shares,
      input.amount,
      input.currency,
      actor.householdId,
    );
    const expense = await createExpense({
      ...input,
      householdId: new Types.ObjectId(actor.householdId),
      createdBy: new Types.ObjectId(actor.userId),
      payerId: new Types.ObjectId(input.payerId),
      amount: Types.Decimal128.fromString(input.amount),
      participants,
      status: "pending_acceptance",
    });

    await recordAuditEvent({
      actorId: new Types.ObjectId(actor.userId),
      householdId: new Types.ObjectId(actor.householdId),
      action: "expense.created",
      entityType: "expense",
      entityId: expense._id,
    });
    const notification = await this.notify(
      participants.filter((participant) => !participant.isPayer)
        .map((participant) => participant.userId.toString()),
      expense._id.toString(),
    );
    return { expense, notification };
  }

  async list(actor: ExpenseActor, limit: number, offset: number) {
    return listExpenses(actor.householdId, limit, offset);
  }

  async get(expenseId: string, actor: ExpenseActor) {
    const expense = await findExpense(actor.householdId, expenseId);
    if (!expense) throw new AppError(404, "EXPENSE_NOT_FOUND", "No se encontró el gasto.");
    return expense;
  }

  async update(expenseId: string, input: UpdateExpenseInput, actor: ExpenseActor) {
    const expense = await this.get(expenseId, actor);
    this.requireOwnerOrAdmin(expense.createdBy.toString(), actor);
    if (expense.status !== "pending_acceptance") {
      throw new AppError(409, "EXPENSE_NOT_PENDING", "Solo se pueden editar propuestas pendientes.");
    }

    const payerId = input.payerId ?? expense.payerId.toString();
    const participantIds = input.participantIds ??
      expense.participants.filter((participant) => !participant.isPayer)
        .map((participant) => participant.userId.toString());
    const amount = input.amount ?? expense.amount.toString();
    const currency = input.currency ?? expense.currency;
    const distributionChanged = Boolean(
      input.amount || input.currency || input.payerId || input.participantIds || input.shares,
    );
    const shares = input.shares ?? (
      distributionChanged
        ? undefined
        : expense.participants.map((participant) => ({
            userId: participant.userId.toString(),
            amount: participant.shareAmount.toString(),
          }))
    );
    const participants = await this.buildHouseholdParticipants(
      payerId,
      participantIds,
      shares,
      amount,
      currency,
      actor.householdId,
    );

    expense.set({
      description: input.description ?? expense.description,
      category: input.category ?? expense.category,
      spentAt: input.spentAt ?? expense.spentAt,
      notes: input.notes === undefined ? expense.notes : input.notes,
      payerId: new Types.ObjectId(payerId),
      amount: Types.Decimal128.fromString(amount),
      currency,
      participants,
      status: "pending_acceptance",
    });
    for (const participant of expense.participants) {
      participant.response = participant.isPayer ? "accepted" : "pending";
      participant.respondedAt = undefined;
    }

    const updated = await saveExpense(expense);
    await recordAuditEvent({
      actorId: new Types.ObjectId(actor.userId),
      householdId: new Types.ObjectId(actor.householdId),
      action: "expense.updated",
      entityType: "expense",
      entityId: updated._id,
      metadata: { changedFields: Object.keys(input) },
    });
    const notification = await this.notify(
      participants.filter((participant) => !participant.isPayer)
        .map((participant) => participant.userId.toString()),
      updated._id.toString(),
    );
    return { expense: updated, notification };
  }

  async remove(expenseId: string, actor: ExpenseActor): Promise<void> {
    const expense = await this.get(expenseId, actor);
    this.requireOwnerOrAdmin(expense.createdBy.toString(), actor);
    if (actor.role !== "admin" && expense.status !== "pending_acceptance") {
      throw new AppError(409, "EXPENSE_NOT_PENDING", "Solo se pueden eliminar gastos pendientes.");
    }
    await deleteExpense(actor.householdId, expenseId);
    await recordAuditEvent({
      actorId: new Types.ObjectId(actor.userId),
      householdId: new Types.ObjectId(actor.householdId),
      action: "expense.deleted",
      entityType: "expense",
      entityId: expense._id,
    });
  }

  async respond(
    expenseId: string,
    response: "accepted" | "rejected",
    actor: ExpenseActor,
  ) {
    const updated = await respondToExpense(
      actor.householdId,
      expenseId,
      actor.userId,
      response,
    );
    if (!updated) {
      const exists = await findExpense(actor.householdId, expenseId);
      if (!exists) throw new AppError(404, "EXPENSE_NOT_FOUND", "No se encontró el gasto.");
      throw new AppError(409, "EXPENSE_NOT_PENDING", "El gasto no admite otra respuesta.");
    }

    await recordAuditEvent({
      actorId: new Types.ObjectId(actor.userId),
      householdId: new Types.ObjectId(actor.householdId),
      action: response === "accepted" ? "expense.accepted" : "expense.rejected",
      entityType: "expense",
      entityId: updated._id,
    });
    const notification = await this.notify(
      updated.participants
        .map((participant) => participant.userId.toString())
        .filter((userId) => userId !== actor.userId),
      updated._id.toString(),
    );
    return { expense: updated, notification };
  }

  private async buildHouseholdParticipants(
    payerId: string,
    participantIds: string[],
    shares: ExpenseParticipantInput[] | undefined,
    amount: string,
    currency: ExpenseCurrency,
    householdId: string,
  ) {
    const allIds = [...new Set([payerId, ...participantIds])];
    if (allIds.some((id) => !Types.ObjectId.isValid(id))) {
      throw new AppError(400, "INVALID_USER_ID", "Un identificador de usuario no es válido.");
    }
    const users = await findActiveUsersInHousehold(householdId, allIds);
    if (users.length !== allIds.length) {
      throw new AppError(404, "HOUSEHOLD_MEMBER_NOT_FOUND", "Un participante no pertenece al hogar activo.");
    }

    return buildParticipants(payerId, participantIds, amount, currency, shares);
  }

  private requireOwnerOrAdmin(ownerId: string, actor: ExpenseActor): void {
    if (actor.role !== "admin" && ownerId !== actor.userId) {
      throw new AppError(403, "FORBIDDEN", "No tienes permiso para modificar este gasto.");
    }
  }

  private async notify(userIds: string[], expenseId: string) {
    try {
      const tokens = await listFcmTokens(userIds);
      if (tokens.length === 0) return { status: "no_registered_devices", delivered: 0 };
      const result = await this.pushSender.send(tokens, {
        title: "Gasto pendiente",
        body: "Tienes una nueva actualización de un gasto compartido.",
        expenseId,
      });
      if (result.failed > 0) {
        this.logger.warn({ failed: result.failed }, "Some push notifications failed");
      }
      return {
        status: result.failed > 0 ? "partial" : "sent",
        delivered: result.delivered,
      };
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      this.logger.error({ errorName }, "Push notification delivery failed");
      return { status: "failed", delivered: 0 };
    }
  }
}

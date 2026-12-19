import type { HydratedDocument } from "mongoose";
import type { ExpenseDocument } from "../models/expense.model.js";
import type { HouseholdDocument } from "../models/household.model.js";
import type { UserDocument } from "../models/user.model.js";

export function presentUser(user: HydratedDocument<UserDocument>) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    householdId: user.householdId.toString(),
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export function presentHousehold(household: HydratedDocument<HouseholdDocument>) {
  return {
    id: household._id.toString(),
    adminId: household.adminId.toString(),
    memberIds: household.memberIds.map((memberId) => memberId.toString()),
    createdAt: household.createdAt,
  };
}

export function presentExpense(expense: HydratedDocument<ExpenseDocument>) {
  return {
    id: expense._id.toString(),
    householdId: expense.householdId.toString(),
    createdBy: expense.createdBy.toString(),
    payerId: expense.payerId.toString(),
    description: expense.description,
    amount: expense.amount.toString(),
    currency: expense.currency,
    category: expense.category,
    spentAt: expense.spentAt,
    notes: expense.notes,
    participants: expense.participants.map((participant) => ({
      userId: participant.userId.toString(),
      shareAmount: participant.shareAmount.toString(),
      isPayer: participant.isPayer,
      response: participant.response,
      respondedAt: participant.respondedAt,
    })),
    status: expense.status,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}

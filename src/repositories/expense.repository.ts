import { Expense } from "../models/expense.model.js";
import type { ExpenseDocument } from "../models/expense.model.js";

export async function createExpense(input: Partial<ExpenseDocument>) {
  return Expense.create(input);
}

export async function findExpense(householdId: string, expenseId: string) {
  return Expense.findOne({ _id: expenseId, householdId });
}

export async function listExpenses(householdId: string, limit: number, offset: number) {
  return Expense.find({ householdId })
    .sort({ spentAt: -1, _id: -1 })
    .skip(offset)
    .limit(limit);
}

export async function saveExpense(
  expense: NonNullable<Awaited<ReturnType<typeof findExpense>>>,
) {
  return expense.save();
}

export async function deleteExpense(householdId: string, expenseId: string) {
  return Expense.findOneAndDelete({ _id: expenseId, householdId });
}

export async function respondToExpense(
  householdId: string,
  expenseId: string,
  userId: string,
  response: "accepted" | "rejected",
) {
  const updated = await Expense.findOneAndUpdate(
    {
      _id: expenseId,
      householdId,
      status: "pending_acceptance",
      participants: { $elemMatch: { userId, isPayer: false, response: "pending" } },
    },
    {
      $set: {
        "participants.$.response": response,
        "participants.$.respondedAt": new Date(),
        ...(response === "rejected" ? { status: "rejected" } : {}),
      },
      $inc: { __v: 1 },
    },
    { new: true, runValidators: true },
  );

  if (!updated || response === "rejected") return updated;
  const allAccepted = updated.participants.every(
    (participant) => participant.isPayer || participant.response === "accepted",
  );
  if (!allAccepted) return updated;

  return Expense.findOneAndUpdate(
    {
      _id: updated._id,
      householdId,
      status: "pending_acceptance",
      participants: {
        $not: { $elemMatch: { isPayer: false, response: { $ne: "accepted" } } },
      },
    },
    { $set: { status: "accepted" }, $inc: { __v: 1 } },
    { new: true, runValidators: true },
  );
}

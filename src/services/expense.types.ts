import { expenseCurrencies } from "../models/expense.model.js";

export type ExpenseCurrency = (typeof expenseCurrencies)[number];

export interface ExpenseParticipantInput {
  userId: string;
  amount: string;
}

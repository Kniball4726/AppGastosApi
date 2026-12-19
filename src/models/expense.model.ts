import { model, Schema, Types } from "mongoose";

export const expenseCurrencies = ["ARS", "USD", "BTC", "ETH", "USDT"] as const;
export const expenseStatuses = [
  "pending_acceptance",
  "accepted",
  "rejected",
  "cancelled",
] as const;
export const participantResponses = ["pending", "accepted", "rejected"] as const;

type ExpenseCurrency = (typeof expenseCurrencies)[number];

const currencyPrecision: Record<ExpenseCurrency, number> = {
  ARS: 2,
  USD: 2,
  BTC: 8,
  ETH: 18,
  USDT: 6,
};

export interface ExpenseParticipant {
  userId: Types.ObjectId;
  shareAmount: Types.Decimal128;
  isPayer: boolean;
  response: (typeof participantResponses)[number];
  respondedAt?: Date;
}

export interface ExpenseDocument {
  householdId: Types.ObjectId;
  createdBy: Types.ObjectId;
  payerId: Types.ObjectId;
  description: string;
  amount: Types.Decimal128;
  currency: ExpenseCurrency;
  category: string;
  spentAt: Date;
  notes?: string;
  participants: ExpenseParticipant[];
  status: (typeof expenseStatuses)[number];
  createdAt?: Date;
  updatedAt?: Date;
}

function toMinorUnits(value: string, scale: number): bigint | undefined {
  const match = /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(value);
  if (!match) return undefined;

  const [, sign, whole, fraction = "", exponentText = "0"] = match;
  const exponent = Number(exponentText);
  const decimalPlaces = fraction.length - exponent;
  if (!Number.isInteger(exponent) || decimalPlaces > scale) return undefined;

  const coefficient = BigInt(`${whole}${fraction}`);
  const units = coefficient * 10n ** BigInt(scale - decimalPlaces);
  return sign === "-" ? -units : units;
}

function isPositiveDecimal(value: Types.Decimal128): boolean {
  const text = value.toString();
  return (
    /^[+]?(?:(?:\d+(?:\.\d*)?)|(?:\.\d+))(?:e[+-]?\d+)?$/i.test(text) &&
    /[1-9]/.test(text)
  );
}

const participantSchema = new Schema<ExpenseParticipant>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    shareAmount: {
      type: Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: isPositiveDecimal,
        message: "Share amount must be greater than zero.",
      },
    },
    isPayer: { type: Boolean, required: true, default: false },
    response: { type: String, enum: participantResponses, required: true, default: "pending" },
    respondedAt: Date,
  },
  { _id: false, strict: "throw" },
);

const expenseSchema = new Schema<ExpenseDocument>(
  {
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    payerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: isPositiveDecimal,
        message: "Amount must be greater than zero.",
      },
    },
    currency: { type: String, enum: expenseCurrencies, required: true },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    spentAt: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    participants: {
      type: [participantSchema],
      required: true,
      validate: {
        validator: (participants: ExpenseParticipant[]) => participants.length >= 2,
        message: "An expense must include a payer and at least one other participant.",
      },
    },
    status: {
      type: String,
      enum: expenseStatuses,
      required: true,
      default: "pending_acceptance",
    },
  },
  { timestamps: true, strict: "throw", optimisticConcurrency: true },
);

expenseSchema.pre("validate", function () {
  const scale = currencyPrecision[this.currency];
  if (this.amount && scale !== undefined) {
    const total = toMinorUnits(this.amount.toString(), scale);
    if (total === undefined || total <= 0n) {
      this.invalidate("amount", `Amount exceeds ${scale} decimal places or is invalid.`);
    }

    let sharesTotal = 0n;
    for (const [index, participant] of this.participants.entries()) {
      if (!participant.shareAmount) continue;
      const share = toMinorUnits(participant.shareAmount.toString(), scale);
      if (share === undefined || share <= 0n) {
        this.invalidate(
          `participants.${index}.shareAmount`,
          `Share exceeds ${scale} decimal places or is invalid.`,
        );
      } else {
        sharesTotal += share;
      }
    }

    if (total !== undefined && sharesTotal !== total) {
      this.invalidate("participants", "Participant shares must equal the expense total.");
    }
  }

  const payerId = this.payerId?.toString();
  const payers = this.participants.filter((participant) => participant.isPayer);
  if (
    payers.length !== 1 ||
    payers[0]?.userId?.toString() !== payerId ||
    payers[0]?.response !== "accepted"
  ) {
    this.invalidate("participants", "Exactly one accepted participant must match the payer.");
  }

  const participantIds = this.participants
    .map((participant) => participant.userId?.toString())
    .filter((userId): userId is string => Boolean(userId));
  if (
    participantIds.length !== this.participants.length ||
    new Set(participantIds).size !== participantIds.length
  ) {
    this.invalidate("participants", "A user can only participate once in an expense.");
  }

  if (
    this.status === "accepted" &&
    this.participants.some((participant) => !participant.isPayer && participant.response !== "accepted")
  ) {
    this.invalidate("status", "Every selected participant must accept the expense.");
  }
});

expenseSchema.index({ householdId: 1, spentAt: -1 });
expenseSchema.index({ householdId: 1, status: 1, createdAt: -1 });
expenseSchema.index({ "participants.userId": 1, status: 1 });

export const Expense = model<ExpenseDocument>("Expense", expenseSchema);

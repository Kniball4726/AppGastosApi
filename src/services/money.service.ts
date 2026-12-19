import { Types } from "mongoose";
import { AppError } from "../errors/app-error.js";
import type { ExpenseCurrency, ExpenseParticipantInput } from "./expense.types.js";

const precision: Record<ExpenseCurrency, number> = {
  ARS: 2,
  USD: 2,
  BTC: 8,
  ETH: 18,
  USDT: 6,
};

function isExpenseCurrency(currency: string): currency is ExpenseCurrency {
  return Object.hasOwn(precision, currency);
}

export function currencyScale(currency: string): number {
  if (!isExpenseCurrency(currency)) {
    throw new AppError(400, "UNSUPPORTED_CURRENCY", "La moneda no está habilitada.");
  }
  return precision[currency];
}

export function toMinorUnits(value: string, scale: number): bigint {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) throw new AppError(400, "INVALID_AMOUNT", "El importe debe ser decimal positivo.");
  const [, whole, fraction = ""] = match;
  if (fraction.length > scale) {
    throw new AppError(400, "INVALID_AMOUNT_SCALE", "El importe excede la precisión de la moneda.");
  }
  const units = BigInt(`${whole}${fraction.padEnd(scale, "0")}`);
  if (units <= 0n) throw new AppError(400, "INVALID_AMOUNT", "El importe debe ser mayor que cero.");
  return units;
}

export function fromMinorUnits(units: bigint, scale: number): string {
  const factor = 10n ** BigInt(scale);
  const whole = units / factor;
  const fraction = (units % factor).toString().padStart(scale, "0");
  return scale === 0 ? whole.toString() : `${whole}.${fraction}`;
}

export function buildParticipants(
  payerId: string,
  participantIds: string[],
  amount: string,
  currency: string,
  customShares?: ExpenseParticipantInput[],
) {
  const scale = currencyScale(currency);
  const totalUnits = toMinorUnits(amount, scale);
  const selectedIds = participantIds.filter((id) => id !== payerId);
  const uniqueIds = new Set(selectedIds);
  if (uniqueIds.size !== selectedIds.length) {
    throw new AppError(400, "DUPLICATE_PARTICIPANT", "Un miembro no puede repetirse.");
  }
  if (selectedIds.length === 0) {
    throw new AppError(400, "PARTICIPANTS_REQUIRED", "Selecciona al menos un participante.");
  }

  const ids = [payerId, ...selectedIds];
  const shares = customShares
    ? customShareAmounts(ids, customShares, totalUnits, scale)
    : equalShares(ids, totalUnits);

  return ids.map((userId) => {
    const share = shares.get(userId);
    if (share === undefined) {
      throw new AppError(500, "SHARE_CALCULATION_FAILED", "No se pudo calcular la división.");
    }
    return {
      userId: new Types.ObjectId(userId),
      shareAmount: Types.Decimal128.fromString(fromMinorUnits(share, scale)),
      isPayer: userId === payerId,
      response: userId === payerId ? "accepted" as const : "pending" as const,
    };
  });
}

function equalShares(ids: string[], totalUnits: bigint): Map<string, bigint> {
  const part = totalUnits / BigInt(ids.length);
  const remainder = totalUnits % BigInt(ids.length);
  if (part === 0n) {
    throw new AppError(400, "AMOUNT_TOO_SMALL", "El importe no alcanza para todos los participantes.");
  }
  const shares = new Map(ids.map((id) => [id, part]));
  shares.set(ids[0], part + remainder);
  return shares;
}

function customShareAmounts(
  ids: string[],
  shares: ExpenseParticipantInput[],
  totalUnits: bigint,
  scale: number,
): Map<string, bigint> {
  if (shares.length !== ids.length) {
    throw new AppError(400, "INVALID_SHARES", "Debe indicarse una parte para cada participante.");
  }
  const amounts = new Map<string, bigint>();
  for (const share of shares) {
    if (!ids.includes(share.userId) || amounts.has(share.userId)) {
      throw new AppError(400, "INVALID_SHARES", "Las partes no coinciden con los participantes.");
    }
    amounts.set(share.userId, toMinorUnits(share.amount, scale));
  }
  const totalShares = [...amounts.values()].reduce((total, share) => total + share, 0n);
  if (totalShares !== totalUnits) {
    throw new AppError(400, "INVALID_SHARES", "La suma de las partes debe ser igual al total.");
  }
  return amounts;
}

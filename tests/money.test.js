import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { AppError } from "../dist/errors/app-error.js";
import { buildParticipants, toMinorUnits } from "../dist/services/money.service.js";

const id = () => new Types.ObjectId().toString();

test("payer selected as participant is counted once and gets the remainder", () => {
  const payerId = id();
  const firstMember = id();
  const secondMember = id();
  const participants = buildParticipants(
    payerId,
    [firstMember, payerId, secondMember],
    "10.01",
    "ARS",
  );

  assert.equal(participants.length, 3);
  assert.equal(participants[0].userId.toString(), payerId);
  assert.equal(participants[0].shareAmount.toString(), "3.35");
  assert.equal(participants[1].shareAmount.toString(), "3.33");
  assert.equal(participants[2].shareAmount.toString(), "3.33");
});

test("custom shares must cover each unique participant and equal the total", () => {
  const payerId = id();
  const memberId = id();
  const shares = [
    { userId: payerId, amount: "4.00" },
    { userId: memberId, amount: "6.00" },
  ];

  const participants = buildParticipants(payerId, [memberId], "10.00", "USD", shares);
  assert.deepEqual(participants.map((part) => part.shareAmount.toString()), ["4.00", "6.00"]);

  assert.throws(
    () => buildParticipants(payerId, [memberId], "10.00", "USD", [
      { userId: payerId, amount: "4.00" },
      { userId: memberId, amount: "5.99" },
    ]),
    (error) => error instanceof AppError && error.code === "INVALID_SHARES",
  );
});

test("money parsing enforces currency precision without floating point", () => {
  assert.equal(toMinorUnits("0.00000001", 8), 1n);
  assert.throws(
    () => toMinorUnits("1.001", 2),
    (error) => error instanceof AppError && error.code === "INVALID_AMOUNT_SCALE",
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { AuditLog } from "../dist/models/audit-log.model.js";
import { Expense } from "../dist/models/expense.model.js";
import { Household } from "../dist/models/household.model.js";
import { RefreshSession } from "../dist/models/refresh-session.model.js";
import { User } from "../dist/models/user.model.js";

const decimal = (value) => Types.Decimal128.fromString(value);

function validExpense(overrides = {}) {
  const payerId = new Types.ObjectId();
  const participantId = new Types.ObjectId();
  return new Expense({
    householdId: new Types.ObjectId(),
    createdBy: payerId,
    payerId,
    description: "Compra familiar",
    amount: decimal("100.00"),
    currency: "ARS",
    category: "Alimentos",
    spentAt: new Date("2026-12-19T12:00:00Z"),
    participants: [
      { userId: payerId, shareAmount: decimal("50.00"), isPayer: true, response: "accepted" },
      { userId: participantId, shareAmount: decimal("50.00"), isPayer: false, response: "pending" },
    ],
    ...overrides,
  });
}

test("User normaliza el correo y requiere pertenencia y hash", async () => {
  const user = new User({
    name: " Ana ",
    email: "ANA@example.com ",
    passwordHash: "argon2-hash",
    householdId: new Types.ObjectId(),
  });

  await user.validate();
  assert.equal(user.email, "ana@example.com");
  assert.equal(User.schema.path("passwordHash").options.select, false);
  assert.equal(User.schema.path("fcmDevices.registrationToken").options.select, false);
  assert.equal(user.toJSON().passwordHash, undefined);
  assert.equal(user.toJSON().fcmDevices, undefined);
  assert.equal(user.toObject().passwordHash, undefined);
});

test("Household solo almacena hashes para invitaciones de un uso", async () => {
  const adminId = new Types.ObjectId();
  const household = new Household({
    adminId,
    memberIds: [adminId],
    invitations: [{
      email: "member@example.com",
      tokenHash: "sha256-hash",
      invitedBy: new Types.ObjectId(),
      expiresAt: new Date("2026-12-20T12:00:00Z"),
    }],
  });

  await household.validate();
  assert.equal(household.invitations[0].tokenHash, "sha256-hash");
  assert.equal(household.invitations[0].token, undefined);
  assert.equal(household.toJSON().invitations[0].tokenHash, undefined);
  assert.equal(household.toObject().invitations[0].tokenHash, undefined);
});

test("Household exige que el administrador pertenezca al hogar", async () => {
  const household = new Household({
    adminId: new Types.ObjectId(),
    memberIds: [new Types.ObjectId()],
  });
  await assert.rejects(household.validate(), (error) => Boolean(error.errors.adminId));
});

test("Expense exige que partes exactas sumen el total", async () => {
  await validExpense().validate();

  const invalid = validExpense({
    participants: [
      { userId: new Types.ObjectId(), shareAmount: decimal("49.99"), isPayer: true, response: "accepted" },
      { userId: new Types.ObjectId(), shareAmount: decimal("50.00"), response: "pending" },
    ],
  });
  await assert.rejects(invalid.validate(), (error) => Boolean(error.errors.participants));
});

test("Expense rechaza importes con escala superior a la moneda", async () => {
  const invalid = validExpense({ amount: decimal("100.001") });
  await assert.rejects(invalid.validate(), (error) => Boolean(error.errors.amount));
});

test("Expense devuelve error de validación cuando falta una parte", async () => {
  const invalid = validExpense({
    participants: [
      { userId: new Types.ObjectId(), isPayer: true, response: "accepted" },
      { userId: new Types.ObjectId(), shareAmount: decimal("100.00"), response: "pending" },
    ],
  });
  await assert.rejects(invalid.validate(), (error) => Boolean(error.errors.participants));
});

test("Expense no puede aceptarse hasta que todos respondan", async () => {
  const invalid = validExpense({ status: "accepted" });
  await assert.rejects(invalid.validate(), (error) => Boolean(error.errors.status));
});

test("AuditLog rechaza metadatos no permitidos como tokens", async () => {
  const log = new AuditLog({
    action: "auth.login.succeeded",
    entityType: "authentication",
    metadata: { accessToken: "secret" },
  });

  await assert.rejects(log.validate(), (error) => Boolean(error.errors.metadata));
});

test("RefreshSession almacena hashes y define expiración", async () => {
  const session = new RefreshSession({
    userId: new Types.ObjectId(),
    tokenHash: "refresh-hash",
    deviceId: "device-1",
    expiresAt: new Date("2026-12-20T12:00:00Z"),
  });

  await session.validate();
  assert.equal(RefreshSession.schema.path("tokenHash").options.select, false);
  assert.equal(session.toObject().tokenHash, undefined);
  assert.equal(session.toJSON().tokenHash, undefined);
  assert.equal(RefreshSession.schema.indexes().some(([keys, options]) =>
    keys.expiresAt === 1 && options.expireAfterSeconds === 0), true);
});

import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import type pino from "pino";
import { AppError } from "../errors/app-error.js";
import type { AppConfig } from "../config/env.js";
import { createInvitationEmailSender } from "../integrations/email/smtp-email.service.js";
import { recordAuditEvent } from "../repositories/audit-log.repository.js";
import {
  addInvitation,
  findHouseholdById,
  removeHouseholdMember,
  removeInvitation,
} from "../repositories/household.repository.js";
import {
  disableUser,
  findUserByEmail,
  listHouseholdUsers,
} from "../repositories/user.repository.js";
import { hashToken } from "./token.service.js";

export class HouseholdService {
  private readonly emailSender;

  constructor(
    config: AppConfig,
    private readonly logger: pino.Logger,
  ) {
    this.emailSender = createInvitationEmailSender(config);
  }

  async getHousehold(householdId: string) {
    const household = await findHouseholdById(householdId);
    if (!household) throw new AppError(404, "HOUSEHOLD_NOT_FOUND", "No se encontró el hogar.");
    const members = await listHouseholdUsers(householdId);
    return { household, members };
  }

  async inviteMember(householdId: string, inviterId: string, email: string) {
    if (!this.emailSender.ready) {
      throw new AppError(503, "EMAIL_UNAVAILABLE", "El envío de invitaciones no está configurado.");
    }
    if (await findUserByEmail(email)) {
      throw new AppError(409, "EMAIL_IN_USE", "El correo ya pertenece a un usuario.");
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const result = await addInvitation(householdId, {
      email,
      tokenHash,
      invitedBy: new Types.ObjectId(inviterId),
      expiresAt,
    });
    if (result.matchedCount !== 1) {
      throw new AppError(404, "HOUSEHOLD_NOT_FOUND", "No se encontró el hogar.");
    }

    try {
      await this.emailSender.sendInvitation(email, token);
    } catch (error) {
      await removeInvitation(householdId, tokenHash);
      const errorName = error instanceof Error ? error.name : "UnknownError";
      this.logger.error({ errorName }, "Household invitation email failed");
      if (error instanceof AppError) throw error;
      throw new AppError(503, "INVITATION_EMAIL_FAILED", "No se pudo enviar la invitación.");
    }

    await recordAuditEvent({
      actorId: new Types.ObjectId(inviterId),
      householdId: new Types.ObjectId(householdId),
      action: "household.invitation.created",
      entityType: "household",
    });
    return { email, expiresAt };
  }

  async removeMember(householdId: string, adminId: string, memberId: string): Promise<void> {
    if (adminId === memberId) {
      throw new AppError(400, "ADMIN_CANNOT_REMOVE_SELF", "El administrador no puede quitarse a sí mismo.");
    }
    const household = await findHouseholdById(householdId);
    if (!household || !household.memberIds.some((id) => id.toString() === memberId)) {
      throw new AppError(404, "MEMBER_NOT_FOUND", "No se encontró el miembro del hogar.");
    }

    const disabled = await disableUser(memberId, householdId);
    if (disabled.matchedCount !== 1) {
      throw new AppError(404, "MEMBER_NOT_FOUND", "No se encontró el miembro del hogar.");
    }
    await removeHouseholdMember(householdId, memberId);
    await recordAuditEvent({
      actorId: new Types.ObjectId(adminId),
      householdId: new Types.ObjectId(householdId),
      action: "household.member.removed",
      entityType: "household",
      entityId: new Types.ObjectId(memberId),
    });
  }
}

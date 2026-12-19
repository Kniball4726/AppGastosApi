import argon2 from "argon2";
import { Types } from "mongoose";
import type { HydratedDocument } from "mongoose";
import { AppError } from "../errors/app-error.js";
import { Household } from "../models/household.model.js";
import { User } from "../models/user.model.js";
import type { UserDocument } from "../models/user.model.js";
import { recordAuditEvent } from "../repositories/audit-log.repository.js";
import { createHousehold } from "../repositories/household.repository.js";
import {
  createRefreshSession,
  findRefreshSessionByHash,
  listRefreshSessions,
  revokeAllRefreshSessions,
  revokeRefreshSession,
} from "../repositories/refresh-session.repository.js";
import {
  createUser,
  findUserByEmail,
  findUserById,
} from "../repositories/user.repository.js";
import type { AppConfig } from "../config/env.js";
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyRefreshToken,
} from "./token.service.js";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  deviceId: string;
}

interface LoginInput {
  email: string;
  password: string;
  deviceId: string;
}

interface InvitationAcceptInput {
  name: string;
  password: string;
  deviceId: string;
  token: string;
}

export class AuthService {
  constructor(private readonly config: AppConfig) {}

  async register(input: RegisterInput) {
    if (await findUserByEmail(input.email)) {
      throw new AppError(409, "EMAIL_IN_USE", "El correo ya está registrado.");
    }

    const userId = new Types.ObjectId();
    const householdId = new Types.ObjectId();
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    await createHousehold({ _id: householdId, adminId: userId, memberIds: [userId] });

    let user;
    try {
      user = await createUser({
        _id: userId,
        name: input.name,
        email: input.email,
        passwordHash,
        householdId,
        role: "admin",
        status: "active",
      });
    } catch (error) {
      await Household.deleteOne({ _id: householdId });
      throw error;
    }

    return this.issueTokens(user, input.deviceId);
  }

  async acceptInvitation(input: InvitationAcceptInput) {
    const invitationHash = hashToken(input.token);
    const household = await Household.findOne({ "invitations.tokenHash": invitationHash })
      .select("+invitations.tokenHash");
    const invitation = household?.invitations.find(
      (candidate) => candidate.tokenHash === invitationHash,
    );
    if (
      !household ||
      !invitation ||
      invitation.acceptedAt ||
      invitation.expiresAt <= new Date()
    ) {
      throw new AppError(400, "INVITATION_INVALID", "La invitación expiró o ya fue utilizada.");
    }
    if (await findUserByEmail(invitation.email)) {
      throw new AppError(409, "EMAIL_IN_USE", "El correo ya pertenece a un usuario.");
    }

    const userId = new Types.ObjectId();
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const user = await createUser({
      _id: userId,
      name: input.name,
      email: invitation.email,
      passwordHash,
      householdId: household._id,
      role: "member",
      status: "active",
    });
    const accepted = await Household.updateOne(
      {
        _id: household._id,
        invitations: {
          $elemMatch: {
            tokenHash: invitationHash,
            acceptedAt: { $exists: false },
            expiresAt: { $gt: new Date() },
          },
        },
      },
      {
        $addToSet: { memberIds: userId },
        $set: { "invitations.$.acceptedAt": new Date() },
      },
      { runValidators: true },
    );

    if (accepted.modifiedCount !== 1) {
      await User.deleteOne({ _id: userId });
      throw new AppError(409, "INVITATION_ALREADY_USED", "La invitación ya no está disponible.");
    }

    await recordAuditEvent({
      actorId: userId,
      householdId: household._id,
      action: "household.invitation.accepted",
      entityType: "household",
    });
    return this.issueTokens(user, input.deviceId);
  }

  async login(input: LoginInput) {
    const user = await findUserByEmail(input.email);
    const validPassword = user
      ? await argon2.verify(user.passwordHash, input.password)
      : false;
    if (!user || !validPassword || user.status !== "active") {
      await recordAuditEvent({
        actorId: user?._id,
        householdId: user?.householdId,
        action: "auth.login.failed",
        entityType: "authentication",
        metadata: { outcome: "failure" },
      });
      throw new AppError(401, "INVALID_CREDENTIALS", "El correo o la contraseña no son válidos.");
    }

    const tokens = await this.issueTokens(user, input.deviceId);
    await recordAuditEvent({
      actorId: user._id,
      householdId: user.householdId,
      action: "auth.login.succeeded",
      entityType: "authentication",
      metadata: { outcome: "success" },
    });
    return tokens;
  }

  async refresh(refreshToken: string) {
    let claims;
    try {
      claims = await verifyRefreshToken(this.config, refreshToken);
    } catch {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "La sesión expiró o no es válida.");
    }

    const session = await findRefreshSessionByHash(hashToken(refreshToken));
    if (!session || session.userId.toString() !== claims.userId) {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "La sesión expiró o no es válida.");
    }
    if (session.revokedAt) {
      await revokeAllRefreshSessions(claims.userId);
      throw new AppError(401, "REFRESH_TOKEN_REUSED", "La sesión fue revocada por seguridad.");
    }
    if (session.expiresAt <= new Date()) {
      await revokeRefreshSession(session._id.toString(), claims.userId);
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "La sesión expiró o no es válida.");
    }

    const user = await findUserById(claims.userId);
    if (!user || user.status !== "active") {
      await revokeRefreshSession(session._id.toString(), claims.userId);
      throw new AppError(401, "INVALID_SESSION", "La sesión ya no está activa.");
    }

    await revokeRefreshSession(session._id.toString(), claims.userId);
    return this.issueTokens(user, session.deviceId);
  }

  async logout(refreshToken: string, userId: string): Promise<void> {
    let claims;
    try {
      claims = await verifyRefreshToken(this.config, refreshToken);
    } catch {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "El token de sesión no es válido.");
    }
    if (claims.userId !== userId) {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "El token de sesión no es válido.");
    }

    const session = await findRefreshSessionByHash(hashToken(refreshToken));
    if (session) {
      await revokeRefreshSession(session._id.toString(), userId);
      await recordAuditEvent({
        actorId: session.userId,
        action: "auth.logout",
        entityType: "authentication",
        metadata: { outcome: "success" },
      });
    }
  }

  async me(userId: string) {
    const user = await findUserById(userId);
    if (!user || user.status !== "active") {
      throw new AppError(404, "USER_NOT_FOUND", "No se encontró el usuario.");
    }
    return user;
  }

  async sessions(userId: string) {
    return listRefreshSessions(userId);
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const result = await revokeRefreshSession(sessionId, userId);
    if (result.matchedCount !== 1) {
      throw new AppError(404, "SESSION_NOT_FOUND", "No se encontró la sesión.");
    }
  }

  private async issueTokens(user: HydratedDocument<UserDocument>, deviceId: string) {
    const identity = {
      id: user._id.toString(),
      householdId: user.householdId.toString(),
      role: user.role,
    };
    const refreshToken = await createRefreshToken(this.config, identity);
    await createRefreshSession({
      userId: identity.id,
      tokenHash: hashToken(refreshToken),
      deviceId,
      expiresAt: new Date(Date.now() + this.config.jwtRefreshTtlSeconds * 1000),
    });

    return {
      user,
      accessToken: await createAccessToken(this.config, identity),
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }
}

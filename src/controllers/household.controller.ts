import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { AppError } from "../errors/app-error.js";
import { HouseholdService } from "../services/household.service.js";
import { authenticatedUserId } from "../middleware/authenticate.js";
import { presentHousehold, presentUser } from "../views/presenters.js";
import { sendData } from "../views/api-response.js";

export function createHouseholdController(service: HouseholdService) {
  const getCurrent: RequestHandler = async (request, response) => {
    const householdId = request.auth?.householdId;
    if (!householdId) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
    const result = await service.getHousehold(householdId.toString());
    return sendData(response, 200, {
      household: presentHousehold(result.household),
      members: result.members.map((member) => presentUser(member)),
    });
  };

  const invite: RequestHandler = async (request, response) => {
    const auth = request.auth;
    if (!auth) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
    const invitation = await service.inviteMember(
      auth.householdId.toString(),
      auth.userId.toString(),
      request.body.email,
    );
    return sendData(response, 201, invitation);
  };

  const removeMember: RequestHandler = async (request, response) => {
    const auth = request.auth;
    const memberId = request.params.memberId;
    if (!auth) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
    if (typeof memberId !== "string" || !Types.ObjectId.isValid(memberId)) {
      throw new AppError(400, "INVALID_MEMBER_ID", "El identificador del miembro no es válido.");
    }
    await service.removeMember(
      auth.householdId.toString(),
      authenticatedUserId(request).toString(),
      memberId,
    );
    return sendData(response, 200, { removed: true });
  };

  return { getCurrent, invite, removeMember };
}

import { Types } from "mongoose";
import { Household } from "../models/household.model.js";
import type { HouseholdInvitation } from "../models/household.model.js";

export async function createHousehold(input: {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  memberIds: Types.ObjectId[];
}) {
  return Household.create(input);
}

export async function findHouseholdById(householdId: string) {
  return Household.findById(householdId);
}

export async function addInvitation(
  householdId: string,
  invitation: HouseholdInvitation,
) {
  return Household.updateOne({ _id: householdId }, { $push: { invitations: invitation } });
}

export async function findHouseholdByInvitationHash(tokenHash: string) {
  return Household.findOne({ "invitations.tokenHash": tokenHash })
    .select("+invitations.tokenHash");
}

export async function removeInvitation(householdId: string, tokenHash: string) {
  return Household.updateOne(
    { _id: householdId },
    { $pull: { invitations: { tokenHash } } },
  );
}

export async function acceptInvitation(
  householdId: string,
  tokenHash: string,
  invitedEmail: string,
  memberId: string,
  acceptedAt: Date,
) {
  return Household.updateOne(
    {
      _id: householdId,
      invitations: {
        $elemMatch: {
          tokenHash,
          email: invitedEmail,
          acceptedAt: { $exists: false },
          expiresAt: { $gt: acceptedAt },
        },
      },
    },
    {
      $addToSet: { memberIds: memberId },
      $set: { "invitations.$.acceptedAt": acceptedAt },
    },
    { runValidators: true },
  );
}

export async function removeHouseholdMember(householdId: string, memberId: string) {
  return Household.updateOne(
    { _id: householdId },
    { $pull: { memberIds: memberId } },
  );
}

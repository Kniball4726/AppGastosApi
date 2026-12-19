import { model, Schema, Types } from "mongoose";

export interface HouseholdInvitation {
  email: string;
  tokenHash: string;
  invitedBy: Types.ObjectId;
  expiresAt: Date;
  acceptedAt?: Date;
}

export interface HouseholdDocument {
  adminId: Types.ObjectId;
  memberIds: Types.ObjectId[];
  invitations: HouseholdInvitation[];
  createdAt?: Date;
  updatedAt?: Date;
}

const invitationSchema = new Schema<HouseholdInvitation>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: Date,
  },
  { _id: false, strict: "throw" },
);

const householdSchema = new Schema<HouseholdDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    memberIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      required: true,
      validate: {
        validator: (members: Types.ObjectId[]) => members.length > 0,
        message: "A household must have at least one member.",
      },
    },
    invitations: { type: [invitationSchema], default: [] },
  },
  { timestamps: true, strict: "throw" },
);

householdSchema.pre("validate", function () {
  const memberIds = (this.memberIds ?? []).map((memberId) => memberId.toString());
  if (this.adminId && !memberIds.includes(this.adminId.toString())) {
    this.invalidate("adminId", "The household administrator must be a member.");
  }
  if (new Set(memberIds).size !== memberIds.length) {
    this.invalidate("memberIds", "A user can only belong to a household once.");
  }
});

householdSchema.set("toJSON", {
  transform: (_document, serialized) => {
    for (const invitation of serialized.invitations ?? []) {
      Reflect.deleteProperty(invitation, "tokenHash");
    }
    return serialized;
  },
});
householdSchema.set("toObject", {
  transform: (_document, serialized) => {
    for (const invitation of serialized.invitations ?? []) {
      Reflect.deleteProperty(invitation, "tokenHash");
    }
    return serialized;
  },
});

householdSchema.index({ memberIds: 1 });
householdSchema.index({ adminId: 1 });

export const Household = model<HouseholdDocument>("Household", householdSchema);

import { model, Schema, Types } from "mongoose";

export const auditActions = [
  "auth.login.succeeded",
  "auth.login.failed",
  "auth.logout",
  "household.invitation.created",
  "household.invitation.accepted",
  "household.member.removed",
  "expense.created",
  "expense.updated",
  "expense.accepted",
  "expense.rejected",
  "expense.deleted",
] as const;

export interface AuditMetadata {
  changedFields?: string[];
  outcome?: "success" | "failure";
}

export interface AuditLogDocument {
  actorId?: Types.ObjectId;
  householdId?: Types.ObjectId;
  action: (typeof auditActions)[number];
  entityType: "authentication" | "household" | "expense";
  entityId?: Types.ObjectId;
  metadata?: AuditMetadata;
  createdAt?: Date;
}

const metadataSchema = new Schema<AuditMetadata>(
  {
    changedFields: { type: [String], default: undefined },
    outcome: { type: String, enum: ["success", "failure"] },
  },
  { _id: false, strict: "throw" },
);

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    householdId: { type: Schema.Types.ObjectId, ref: "Household" },
    action: { type: String, enum: auditActions, required: true },
    entityType: {
      type: String,
      enum: ["authentication", "household", "expense"],
      required: true,
    },
    entityId: Schema.Types.ObjectId,
    metadata: metadataSchema,
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

auditLogSchema.index({ householdId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLog = model<AuditLogDocument>("AuditLog", auditLogSchema);

import { model, Schema, Types } from "mongoose";

export interface RefreshSessionDocument {
  userId: Types.ObjectId;
  tokenHash: string;
  deviceId: string;
  expiresAt: Date;
  revokedAt?: Date;
  lastUsedAt: Date;
  createdAt?: Date;
}

const refreshSessionSchema = new Schema<RefreshSessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, select: false },
    deviceId: { type: String, required: true, trim: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    lastUsedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

refreshSessionSchema.set("toJSON", {
  transform: (_document, serialized) => {
    Reflect.deleteProperty(serialized, "tokenHash");
    return serialized;
  },
});
refreshSessionSchema.set("toObject", {
  transform: (_document, serialized) => {
    Reflect.deleteProperty(serialized, "tokenHash");
    return serialized;
  },
});

refreshSessionSchema.index({ tokenHash: 1 }, { unique: true });
refreshSessionSchema.index({ userId: 1, revokedAt: 1 });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession = model<RefreshSessionDocument>(
  "RefreshSession",
  refreshSessionSchema,
);

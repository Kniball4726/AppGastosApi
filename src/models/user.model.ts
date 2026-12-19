import { model, Schema, Types } from "mongoose";

export const userRoles = ["admin", "member"] as const;
export const userStatuses = ["active", "disabled"] as const;
export const fcmPlatforms = ["android", "ios", "web"] as const;

export interface FcmDevice {
  deviceId: string;
  registrationToken: string;
  platform: (typeof fcmPlatforms)[number];
  lastSeenAt: Date;
}

export interface UserDocument {
  name: string;
  email: string;
  passwordHash: string;
  householdId: Types.ObjectId;
  role: (typeof userRoles)[number];
  status: (typeof userStatuses)[number];
  fcmDevices: FcmDevice[];
  createdAt?: Date;
  updatedAt?: Date;
}

const fcmDeviceSchema = new Schema<FcmDevice>(
  {
    deviceId: { type: String, required: true, trim: true },
    registrationToken: { type: String, required: true, select: false },
    platform: { type: String, enum: fcmPlatforms, required: true },
    lastSeenAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false, strict: "throw" },
);

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      select: true,
    },
    passwordHash: { type: String, required: true, select: false },
    householdId: {
      type: Schema.Types.ObjectId,
      ref: "Household",
      required: true,
      index: true,
    },
    role: { type: String, enum: userRoles, required: true, default: "member" },
    status: { type: String, enum: userStatuses, required: true, default: "active" },
    fcmDevices: { type: [fcmDeviceSchema], default: [], select: false },
  },
  { timestamps: true, strict: "throw" },
);

userSchema.set("toJSON", {
  transform: (_document, serialized) => {
    Reflect.deleteProperty(serialized, "passwordHash");
    Reflect.deleteProperty(serialized, "fcmDevices");
    return serialized;
  },
});
userSchema.set("toObject", {
  transform: (_document, serialized) => {
    Reflect.deleteProperty(serialized, "passwordHash");
    Reflect.deleteProperty(serialized, "fcmDevices");
    return serialized;
  },
});

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ householdId: 1, role: 1 });

export const User = model<UserDocument>("User", userSchema);

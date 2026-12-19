import { User } from "../models/user.model.js";
import type { UserDocument } from "../models/user.model.js";

export async function findUserByEmail(email: string) {
  return User.findOne({ email }).select("+passwordHash");
}

export async function findUserById(userId: string) {
  return User.findById(userId);
}

export async function createUser(input: Partial<UserDocument> & { _id?: unknown }) {
  return User.create(input);
}

export async function listHouseholdUsers(householdId: string) {
  return User.find({ householdId, status: "active" })
    .select("name email role createdAt")
    .sort({ createdAt: 1 });
}

export async function findActiveUsersInHousehold(householdId: string, userIds: string[]) {
  return User.find({ _id: { $in: userIds }, householdId, status: "active" }).select("_id");
}

export async function disableUser(userId: string, householdId: string) {
  return User.updateOne({ _id: userId, householdId }, { $set: { status: "disabled" } });
}

export async function registerFcmDevice(
  userId: string,
  device: { deviceId: string; registrationToken: string; platform: "android" | "ios" | "web" },
) {
  await User.updateOne(
    { _id: userId },
    { $pull: { fcmDevices: { deviceId: device.deviceId } } },
  );
  return User.updateOne(
    { _id: userId },
    { $push: { fcmDevices: { ...device, lastSeenAt: new Date() } } },
  );
}

export async function removeFcmDevice(userId: string, deviceId: string) {
  return User.updateOne({ _id: userId }, { $pull: { fcmDevices: { deviceId } } });
}

export async function listFcmTokens(userIds: string[]) {
  const users = await User.find({ _id: { $in: userIds }, status: "active" })
    .select("+fcmDevices +fcmDevices.registrationToken");
  return users.flatMap((user) => user.fcmDevices.map((device) => device.registrationToken));
}

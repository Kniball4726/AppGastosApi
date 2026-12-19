import { RefreshSession } from "../models/refresh-session.model.js";

export async function createRefreshSession(input: {
  userId: string;
  tokenHash: string;
  deviceId: string;
  expiresAt: Date;
}) {
  return RefreshSession.create(input);
}

export async function findRefreshSessionByHash(tokenHash: string) {
  return RefreshSession.findOne({ tokenHash }).select("+tokenHash");
}

export async function revokeRefreshSession(
  sessionId: string,
  userId: string,
  revokedAt = new Date(),
) {
  return RefreshSession.updateOne(
    { _id: sessionId, userId, revokedAt: { $exists: false } },
    { $set: { revokedAt } },
  );
}

export async function revokeAllRefreshSessions(userId: string, revokedAt = new Date()) {
  return RefreshSession.updateMany(
    { userId, revokedAt: { $exists: false } },
    { $set: { revokedAt } },
  );
}

export async function listRefreshSessions(userId: string) {
  return RefreshSession.find({ userId, revokedAt: { $exists: false } })
    .select("-tokenHash")
    .sort({ createdAt: -1 });
}

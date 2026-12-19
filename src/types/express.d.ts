import type { Types } from "mongoose";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: Types.ObjectId;
        householdId: Types.ObjectId;
        role: "admin" | "member";
      };
    }
  }
}

export {};

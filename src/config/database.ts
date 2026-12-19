import mongoose from "mongoose";
import type { AppConfig } from "./env.js";

export async function connectDatabase(config: AppConfig): Promise<void> {
  await mongoose.connect(config.mongoUri, {
    tls: config.mongoTls,
    tlsAllowInvalidCertificates: false,
    serverSelectionTimeoutMS: 10000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

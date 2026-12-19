import { randomUUID } from "node:crypto";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { JWTPayload } from "jose";
import type { AppConfig } from "../config/env.js";
import { AppError } from "../errors/app-error.js";

export interface TokenClaims {
  userId: string;
  householdId: string;
  role: "admin" | "member";
  tokenType: "access" | "refresh";
  tokenId?: string;
}

function signingKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function createAccessToken(
  config: AppConfig,
  user: { id: string; householdId: string; role: "admin" | "member" },
): Promise<string> {
  return new SignJWT({
    householdId: user.householdId,
    role: user.role,
    tokenType: "access",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuer(config.jwtIssuer)
    .setAudience(config.jwtAudience)
    .setIssuedAt()
    .setExpirationTime(`${config.jwtAccessTtlSeconds}s`)
    .sign(signingKey(config.jwtAccessSecret));
}

export async function createRefreshToken(
  config: AppConfig,
  user: { id: string; householdId: string; role: "admin" | "member" },
): Promise<string> {
  return new SignJWT({
    householdId: user.householdId,
    role: user.role,
    tokenType: "refresh",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setJti(randomUUID())
    .setIssuer(config.jwtIssuer)
    .setAudience(config.jwtAudience)
    .setIssuedAt()
    .setExpirationTime(`${config.jwtRefreshTtlSeconds}s`)
    .sign(signingKey(config.jwtRefreshSecret));
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function verifyAccessToken(
  config: AppConfig,
  token: string,
): Promise<TokenClaims> {
  return verifyToken(config, token, "access");
}

export async function verifyRefreshToken(
  config: AppConfig,
  token: string,
): Promise<TokenClaims> {
  return verifyToken(config, token, "refresh");
}

async function verifyToken(
  config: AppConfig,
  token: string,
  expectedType: TokenClaims["tokenType"],
): Promise<TokenClaims> {
  const secret = expectedType === "access"
    ? config.jwtAccessSecret
    : config.jwtRefreshSecret;
  const result = await jwtVerify(token, signingKey(secret), {
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    algorithms: ["HS256"],
  });
  return parseClaims(result.payload, expectedType);
}

function parseClaims(payload: JWTPayload, expectedType: TokenClaims["tokenType"]): TokenClaims {
  if (
    typeof payload.sub !== "string" ||
    typeof payload.householdId !== "string" ||
    (payload.role !== "admin" && payload.role !== "member") ||
    payload.tokenType !== expectedType
  ) {
    throw new AppError(401, "INVALID_TOKEN", "El token no es válido.");
  }
  return {
    userId: payload.sub,
    householdId: payload.householdId,
    role: payload.role,
    tokenType: expectedType,
    tokenId: typeof payload.jti === "string" ? payload.jti : undefined,
  };
}

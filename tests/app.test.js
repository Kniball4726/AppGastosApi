import assert from "node:assert/strict";
import test from "node:test";
import pino from "pino";
import request from "supertest";
import { createApp } from "../dist/app.js";

const config = {
  nodeEnv: "test",
  port: 3000,
  mongoUri: "mongodb://127.0.0.1:27017/appgastos-test",
  mongoTls: false,
  trustProxyHops: 0,
  jwtAccessSecret: "a".repeat(32),
  jwtRefreshSecret: "b".repeat(32),
  jwtIssuer: "appgastos-test",
  jwtAudience: "appgastos-client",
  jwtAccessTtlSeconds: 900,
  jwtRefreshTtlSeconds: 604800,
  corsOrigins: ["https://client.example"],
};

test("health endpoint reports unavailable database without leaking configuration", async () => {
  const response = await request(createApp(config, pino({ enabled: false })))
    .get("/api/v1/health");

  assert.equal(response.status, 503);
  assert.equal(response.body.data.services.database, "unavailable");
  assert.equal(JSON.stringify(response.body).includes(config.mongoUri), false);
  assert.ok(response.headers["x-request-id"]);
});

test("CORS rejects origins outside the configured allowlist", async () => {
  const response = await request(createApp(config, pino({ enabled: false })))
    .get("/api/v1/health")
    .set("Origin", "https://untrusted.example");

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "ORIGIN_NOT_ALLOWED");
});

test("unknown routes return the standard JSON error shape", async () => {
  const response = await request(createApp(config, pino({ enabled: false })))
    .get("/api/v1/missing");

  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, "NOT_FOUND");
});

test("expense routes are mounted and require authentication", async () => {
  const response = await request(createApp(config, pino({ enabled: false })))
    .get("/api/v1/expenses");

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "AUTHENTICATION_REQUIRED");
});

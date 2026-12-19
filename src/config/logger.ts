import pino from "pino";

export function createLogger(environment: string): pino.Logger {
  return pino({
    level: environment === "production" ? "info" : "debug",
    redact: {
      paths: [
        "authorization",
        "password",
        "passwordHash",
        "token",
        "tokenHash",
        "accessToken",
        "refreshToken",
        "registrationToken",
        "clientSecret",
        "smtp.password",
      ],
      censor: "[REDACTED]",
    },
  });
}

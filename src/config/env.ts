import { z } from "zod";

const booleanFromEnv = z.enum(["true", "false"]).transform((value) => value === "true");

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MONGODB_URI: z.string().min(1),
    MONGODB_TLS: booleanFromEnv.default(false),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().min(1).default("appgastos-api"),
    JWT_AUDIENCE: z.string().min(1).default("appgastos-client"),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
    CORS_ORIGINS: z.string().default(""),
    CLIENT_BASE_URL: z.string().url().optional(),
    FCM_SERVICE_ACCOUNT_JSON: z.string().optional(),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_SECURE: booleanFromEnv.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().email().optional(),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV === "production" && !env.MONGODB_TLS) {
      context.addIssue({
        code: "custom",
        path: ["MONGODB_TLS"],
        message: "MongoDB TLS must be enabled in production.",
      });
    }

    if (env.NODE_ENV === "production" && !env.CORS_ORIGINS.trim()) {
      context.addIssue({
        code: "custom",
        path: ["CORS_ORIGINS"],
        message: "Production requires an explicit client origin allowlist.",
      });
    }

    if (env.NODE_ENV === "production" && !env.CLIENT_BASE_URL) {
      context.addIssue({
        code: "custom",
        path: ["CLIENT_BASE_URL"],
        message: "Production requires the client URL for invitation links.",
      });
    }

    if (env.NODE_ENV === "production" && !env.FCM_SERVICE_ACCOUNT_JSON) {
      context.addIssue({
        code: "custom",
        path: ["FCM_SERVICE_ACCOUNT_JSON"],
        message: "Production requires FCM credentials.",
      });
    }

    if (
      env.NODE_ENV === "production" &&
      (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_FROM)
    ) {
      context.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message: "Production requires SMTP configuration for invitations.",
      });
    }

    const smtpConfigured = Boolean(env.SMTP_HOST || env.SMTP_PORT || env.SMTP_FROM);
    if (smtpConfigured && (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_FROM)) {
      context.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message: "SMTP_HOST, SMTP_PORT, and SMTP_FROM must be configured together.",
      });
    }

    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
      context.addIssue({
        code: "custom",
        path: ["SMTP_USER"],
        message: "SMTP_USER and SMTP_PASSWORD must be configured together.",
      });
    }
  });

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  mongoUri: string;
  mongoTls: boolean;
  trustProxyHops: number;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  jwtAccessTtlSeconds: number;
  jwtRefreshTtlSeconds: number;
  corsOrigins: string[];
  clientBaseUrl?: string;
  fcmServiceAccountJson?: string;
  smtp?: {
    host: string;
    port: number;
    secure: boolean;
    user?: string;
    password?: string;
    from: string;
  };
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = environmentSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid application configuration: ${issues}`);
  }

  const env = parsed.data;
  const smtp = env.SMTP_HOST && env.SMTP_PORT && env.SMTP_FROM
    ? {
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        user: env.SMTP_USER,
        password: env.SMTP_PASSWORD,
        from: env.SMTP_FROM,
      }
    : undefined;

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    mongoUri: env.MONGODB_URI,
    mongoTls: env.MONGODB_TLS,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    jwtAccessSecret: env.JWT_ACCESS_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    jwtIssuer: env.JWT_ISSUER,
    jwtAudience: env.JWT_AUDIENCE,
    jwtAccessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
    jwtRefreshTtlSeconds: env.JWT_REFRESH_TTL_SECONDS,
    corsOrigins: env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
    clientBaseUrl: env.CLIENT_BASE_URL,
    fcmServiceAccountJson: env.FCM_SERVICE_ACCOUNT_JSON,
    smtp,
  };
}

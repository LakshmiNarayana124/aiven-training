import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SESSION_SECRET: z
    .string()
    .min(16, "SESSION_SECRET must be at least 16 characters (32+ recommended)"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required for Aiven PostgreSQL"),
  VALKEY_URL: z.string().min(1, "VALKEY_URL is required for Aiven Valkey").optional(),
  KAFKA_BROKERS: z.string().min(1).optional(),
  KAFKA_USERNAME: z.string().optional(),
  KAFKA_PASSWORD: z.string().optional(),
  KAFKA_CLIENT_ID: z.string().default("schedula"),
  KAFKA_SSL: z
    .string()
    .default("true")
    .transform((v) => v.toLowerCase() !== "false"),
  KAFKA_SASL_MECHANISM: z
    .enum(["scram-sha-256", "scram-sha-512", "plain"])
    .default("scram-sha-256"),
  KAFKA_CA_CERT: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("Schedula <noreply@schedula.app>"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvConfigError";
  }
}

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new EnvConfigError(
      `Invalid environment configuration. Check your .env file against .env.example. Details: ${issues}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getOptionalEnvValue(key: keyof NodeJS.ProcessEnv): string | undefined {
  const val = process.env[key];
  return val && val.trim().length > 0 ? val.trim() : undefined;
}

export function getSessionSecretBytes(): Uint8Array {
  const secret = getOptionalEnvValue("SESSION_SECRET");
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new EnvConfigError(
        "SESSION_SECRET must be set to a random string of at least 16 characters in production."
      );
    }
    throw new EnvConfigError(
      "SESSION_SECRET is missing or too short (minimum 16 characters). Configure SESSION_SECRET in .env."
    );
  }
  return new TextEncoder().encode(secret);
}

export function getKafkaEnvConfig() {
  const brokersRaw = getOptionalEnvValue("KAFKA_BROKERS");
  if (!brokersRaw) {
    throw new EnvConfigError(
      "KAFKA_BROKERS is not configured. Set KAFKA_BROKERS in .env with your Aiven Kafka host:port."
    );
  }

  const brokers = brokersRaw
    .split(",")
    .map((b) => b.trim())
    .filter(Boolean);

  if (brokers.length === 0) {
    throw new EnvConfigError("KAFKA_BROKERS must contain at least one broker address.");
  }

  const username = getOptionalEnvValue("KAFKA_USERNAME");
  const password = getOptionalEnvValue("KAFKA_PASSWORD");
  const clientId = getOptionalEnvValue("KAFKA_CLIENT_ID") ?? "schedula";
  const sslEnabled = (getOptionalEnvValue("KAFKA_SSL") ?? "true").toLowerCase() !== "false";
  const mechanismRaw = getOptionalEnvValue("KAFKA_SASL_MECHANISM") ?? "scram-sha-256";
  const mechanism =
    mechanismRaw === "plain" || mechanismRaw === "scram-sha-512"
      ? mechanismRaw
      : "scram-sha-256";
  const caCert = getOptionalEnvValue("KAFKA_CA_CERT");

  return {
    brokers,
    username,
    password,
    clientId,
    sslEnabled,
    mechanism,
    caCert,
  } as const;
}

export function getSmtpConfig() {
  const host = getOptionalEnvValue("SMTP_HOST");
  const port = Number(getOptionalEnvValue("SMTP_PORT") ?? "587");
  const user = getOptionalEnvValue("SMTP_USER");
  const pass = getOptionalEnvValue("SMTP_PASSWORD");
  const from = getOptionalEnvValue("SMTP_FROM") ?? "Schedula <noreply@schedula.app>";

  return {
    configured: Boolean(host && user && pass),
    host,
    port: Number.isFinite(port) && port > 0 ? port : 587,
    user,
    pass,
    from,
  };
}

export function getIntegrationReadiness() {
  return {
    postgresConfigured: Boolean(getOptionalEnvValue("DATABASE_URL")),
    valkeyConfigured: Boolean(getOptionalEnvValue("VALKEY_URL")),
    kafkaConfigured: Boolean(getOptionalEnvValue("KAFKA_BROKERS")),
    sessionSecretConfigured:
      Boolean(getOptionalEnvValue("SESSION_SECRET")) &&
      (getOptionalEnvValue("SESSION_SECRET")?.length ?? 0) >= 16,
    smtpConfigured: getSmtpConfig().configured,
  };
}

import z from "zod";
import { toSeconds } from "../utils/duration.js";

// A duration such as 30s, 15m, 5h or 30d, turned into seconds.
const duration = (fallback: string) =>
  z
    .string()
    .regex(/^\d+[smhd]$/, "Use a duration such as 30s, 15m, 5h or 30d")
    .prefault(fallback)
    .transform(toSeconds);

// An empty line in .env counts as not set.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_EXPIRES_IN: duration("5h"),
  REFRESH_TOKEN_EXPIRES_IN: duration("30d"),
  // Without a trailing slash: browsers send the origin without one.
  CLIENT_URL: z.url().transform((url) => url.replace(/\/+$/, "")),
  // Attempts allowed per IP address in 15 minutes on sign-in and sign-up.
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),

  // Encrypts the agents' secrets in the database. Changing it means every
  // server needs new credentials.
  SECRETS_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, "Use 64 hexadecimal characters"),
  // Address the agents post to, when it differs from CLIENT_URL.
  PUBLIC_API_URL: optional(z.url()),

  // A server is "offline" after this long without a report.
  OFFLINE_MINUTES: z.coerce.number().int().min(1).max(60).default(3),
  REPORT_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),

  // Lets monitors call private and local addresses. For development, or for
  // watching services on your own network; never where strangers can sign up.
  ALLOW_PRIVATE_TARGETS: z.stringbool().default(false),

  // Where domain expiry dates are asked. Empty switches the lookup off.
  DOMAIN_LOOKUP_URL: z.string().default("https://rdap.org/domain/"),

  // New accounts must confirm their address before signing in. Left unset, it
  // is on when a mail server is configured.
  REQUIRE_EMAIL_VERIFICATION: optional(z.stringbool()),

  // Outgoing email. Without SMTP_HOST emails are written to storage/mail.
  SMTP_HOST: optional(z.string()),
  SMTP_PORT: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().default(587),
  ),
  SMTP_SECURE: z.enum(["starttls", "ssl", "none"]).default("starttls"),
  SMTP_USER: optional(z.string()),
  SMTP_PASSWORD: optional(z.string()),
  SMTP_FROM: z.string().default("alerts@pulseforge.localhost"),
  SMTP_FROM_NAME: z.string().default("PulseForge"),
});

export const env = envSchema.parse(process.env);

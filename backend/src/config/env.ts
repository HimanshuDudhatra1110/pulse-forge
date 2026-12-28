import z from "zod";
import { toSeconds } from "../utils/duration.js";

// A duration such as 30s, 15m, 5h or 30d, turned into seconds.
const duration = (fallback: string) =>
  z
    .string()
    .regex(/^\d+[smhd]$/, "Use a duration such as 30s, 15m, 5h or 30d")
    .prefault(fallback)
    .transform(toSeconds);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_EXPIRES_IN: duration("5h"),
  REFRESH_TOKEN_EXPIRES_IN: duration("30d"),
  CLIENT_URL: z.url(),
  // Attempts allowed per IP address in 15 minutes on sign-in and sign-up.
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
});

export const env = envSchema.parse(process.env);

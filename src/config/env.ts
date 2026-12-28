import z from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().default(3000),

  DATABASE_URL: z.url(),

  JWT_ACCESS_SECRET: z.string().min(32),

  JWT_REFRESH_SECRET: z.string().min(32),

  ACCESS_TOKEN_EXPIRES_IN: z.string().default("1h"),

  REFRESH_TOKEN_EXPIRES_IN: z.string().default("15d"),

  CLIENT_URL: z.url(),
});

export const env = envSchema.parse(process.env);

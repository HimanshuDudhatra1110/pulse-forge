import { z } from "zod";

import { pageSchema } from "./page.validator.js";

const DAY = 86_400;

const whole = (min: number, max: number) => z.number().int().min(min).max(max);

const common = {
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name cannot exceed 100 characters"),
  alertEmails: z
    .array(z.email("Invalid email").trim().toLowerCase().max(254))
    .max(10, "At most 10 addresses")
    .transform((list) => [...new Set(list)])
    .optional(),
};

const url = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const { protocol, username, password } = new URL(value);
      // Passwords in an address would be shown to every member.
      return /^https?:$/.test(protocol) && !username && !password;
    } catch {
      return false;
    }
  }, "Enter a full http or https address, without a username in it");

const http = {
  url,
  method: z.enum(["GET", "HEAD", "POST"]),
  expectedStatus: whole(100, 599).nullable(),
  keyword: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .transform((value) => value || null),
  timeoutMs: whole(1000, 30_000),
  intervalSeconds: z
    .number()
    .int("Use a whole number of seconds")
    .min(60, "The shortest interval is 1 minute")
    .max(DAY, "The longest interval for a check is 24 hours"),
  failureThreshold: whole(1, 10),
  expiryAlerts: z.boolean(),
  expiryDays: z
    .array(whole(1, 365))
    .min(1, "Choose at least one day")
    .max(10)
    .transform((days) => [...new Set(days)].sort((a, b) => b - a)),
};

const heartbeat = {
  intervalSeconds: whole(60, 31 * DAY),
  graceSeconds: whole(0, DAY),
};

export const createMonitorSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("http"),
    ...common,
    url: http.url,
    method: http.method.default("GET"),
    expectedStatus: http.expectedStatus.default(null),
    keyword: http.keyword.default(null),
    timeoutMs: http.timeoutMs.default(10_000),
    intervalSeconds: http.intervalSeconds.default(300),
    failureThreshold: http.failureThreshold.default(2),
    expiryAlerts: http.expiryAlerts.default(true),
    expiryDays: http.expiryDays.optional(),
  }),
  z.object({
    kind: z.literal("heartbeat"),
    ...common,
    intervalSeconds: heartbeat.intervalSeconds,
    graceSeconds: heartbeat.graceSeconds.default(300),
  }),
]);

// The kind cannot change, so its own schema is picked once the monitor is known.
export const editMonitorSchemas = {
  http: z.object({ ...common, ...http }).partial(),
  heartbeat: z.object({ ...common, ...heartbeat }).partial(),
};

export const monitorStatusSchema = z.object({ status: z.enum(["active", "paused"]) });

export const incidentFilterSchema = pageSchema.extend({
  monitorPid: z.string().max(16).optional(),
});

export type NewMonitorInput = z.infer<typeof createMonitorSchema>;

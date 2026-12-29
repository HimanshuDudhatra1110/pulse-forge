import { z } from "zod";

import {
  DURATION_MAX,
  DURATION_MIN,
  isRuleKey,
  REPEAT_MAX,
} from "../services/alerts/rules.js";
import { isTimeZone } from "../utils/format.js";

const name = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(150, "Name cannot exceed 150 characters");

// An empty field clears the value.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Cannot exceed ${max} characters`)
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null));

const details = {
  name,
  hostname: optionalText(190),
  ipAddress: optionalText(45),
  description: optionalText(500),
  timezone: z.string().max(64).refine(isTimeZone, "Unknown time zone").optional(),
};

export const createServerSchema = z.object(details);

export const updateServerSchema = z
  .object({
    ...details,
    status: z.enum(["active", "disabled"]),
    alertEmails: z
      .array(z.email("Invalid email").trim().toLowerCase().max(254))
      .max(10, "At most 10 addresses")
      .transform((list) => [...new Set(list)]),
  })
  .partial()
  // Leave out what was not sent.
  .transform((value) =>
    Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)),
  );

export const linkProjectSchema = z.object({ projectPid: z.string().min(1).max(16) });

const whole = (min: number, max: number) => z.number().int().min(min).max(max).nullish();

const ruleChoices = z.object({
  enabled: z.boolean().nullish(),
  threshold: z.number().nullish(),
  thresholdCrit: z.number().nullish(),
  duration: whole(DURATION_MIN, DURATION_MAX),
  repeat: whole(0, REPEAT_MAX),
  repeatCrit: whole(0, REPEAT_MAX),
  recovery: z.boolean().nullish(),
});

export const alertRulesSchema = z.object({
  rules: z
    .record(z.string(), ruleChoices)
    .refine((rules) => Object.keys(rules).every(isRuleKey), "Unknown alert rule"),
});

// Query strings.
const MAX_DAYS = 92;

export const rangeSchema = z
  .object({ from: z.iso.datetime(), to: z.iso.datetime() })
  .transform(({ from, to }) => ({ from: new Date(from), to: new Date(to) }))
  .refine(({ from, to }) => from < to, "The range is empty")
  .refine(
    ({ from, to }) => to.getTime() - from.getTime() <= MAX_DAYS * 86_400_000,
    `The range can be at most ${MAX_DAYS} days`,
  );

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(50),
});

export const reportFilterSchema = z.object({
  flag: z.enum(["files", "ssh", "issues"]).optional(),
});

export const fileFilterSchema = z.object({
  kind: z.enum(["created", "modified", "deleted", "moved", "attrib"]).optional(),
  code: z.enum(["0", "1"]).default("0"),
  q: z.string().trim().max(200).default(""),
});

export const loginFilterSchema = z.object({
  status: z.enum(["accepted", "failed"]).optional(),
  q: z.string().trim().max(100).default(""),
});

export const alertFilterSchema = z.object({ serverPid: z.string().max(16).optional() });

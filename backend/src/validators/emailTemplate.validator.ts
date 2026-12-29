import { z } from "zod";

import { isRuleKey, type RuleKey } from "../services/alerts/rules.js";

const subject = z.string().trim().max(255, "At most 255 characters");
const body = z.string().max(200_000, "The email text is too long");

export const createTemplateSchema = z.object({
  event: z.string().max(40),
  rule: z.custom<RuleKey>(
    (value) => typeof value === "string" && isRuleKey(value),
    "Unknown alert rule",
  ),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
});

export const saveTemplateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  subject,
  body,
  status: z.enum(["active", "inactive"]),
});

export const draftSchema = z.object({
  event: z.string().max(40),
  rule: z.string().max(40).default(""),
  subject,
  body,
});

import { z } from "zod";

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name cannot exceed 60 characters"),
});

export const memberSchema = z.object({
  email: z.email("Invalid email").trim().toLowerCase().max(254),
  role: z.enum(["owner", "member"]).default("member"),
});

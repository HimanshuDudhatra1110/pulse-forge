import { z } from "zod";

import { registerSchema } from "./auth.validator.js";
import { pageSchema } from "./page.validator.js";
import { memberSchema } from "./project.validator.js";

const role = z.enum(["USER", "ADMIN"]);

export const userListSchema = pageSchema.extend({
  search: z.string().trim().max(100).default(""),
});

export const createUserSchema = registerSchema.extend({ role: role.default("USER") });

export const editUserSchema = z.object({
  name: registerSchema.shape.name.optional(),
  role: role.optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export const passwordSchema = registerSchema.pick({ password: true });

export const userProjectSchema = z.object({
  projectPid: z.string().min(1, "Choose a project").max(32),
  role: memberSchema.shape.role,
});

export const userServerSchema = z.object({
  serverPid: z.string().min(1, "Choose a server").max(32),
  role: memberSchema.shape.role,
});

import { z } from "zod";

const email = z.email("Invalid email").trim().toLowerCase().max(254);

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Name must be at least 3 characters")
    .max(50, "Name cannot exceed 50 characters"),
  email,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    // bcrypt silently ignores everything after 72 bytes.
    .refine((value) => Buffer.byteLength(value) <= 72, "Password is too long"),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(200),
  newPassword: registerSchema.shape.password,
});

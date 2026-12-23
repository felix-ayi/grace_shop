import { z } from "zod";
import { newPasswordSchema, usernameSchema } from "@/lib/auth-validation";

export const createManagedUserSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  username: usernameSchema,
  password: newPasswordSchema,
  roleKey: z.enum(["ADMINISTRATOR", "MANAGER", "EMPLOYEE"]),
});
export const updateManagedUserSchema = z.object({
  action: z.enum(["ENABLE", "DISABLE", "ROLE"]),
  roleKey: z.enum(["ADMINISTRATOR", "MANAGER", "EMPLOYEE"]).optional(),
}).refine((value) => value.action !== "ROLE" || Boolean(value.roleKey), {
  message: "Choisissez un rôle.",
  path: ["roleKey"],
});
export const resetManagedPasswordSchema = z.object({ password: newPasswordSchema });

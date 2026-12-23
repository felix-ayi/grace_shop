import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "L’identifiant doit contenir au moins 3 caractères.")
  .max(80, "L’identifiant ne peut pas dépasser 80 caractères.")
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Utilisez uniquement des lettres, chiffres, points, tirets et tirets bas.",
  )
  .transform((value) => value.toLowerCase());

export const loginCredentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const newPasswordSchema = z
  .string()
  .min(12, "Le mot de passe doit contenir au moins 12 caractères.")
  .max(128, "Le mot de passe ne peut pas dépasser 128 caractères.");

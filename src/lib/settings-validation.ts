import { z } from "zod";

const percent = z.string().trim().regex(/^\d{1,3}(?:\.\d{1,2})?$/, "Pourcentage invalide.")
  .refine((v) => Number(v) >= 0 && Number(v) <= 100, "Le pourcentage doit être compris entre 0 et 100.");

export const shopSettingsSchema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(32),
  address: z.string().trim().max(240).optional(),
  receiptFooter: z.string().trim().max(500).optional(),
  allowEmployeeDiscounts: z.boolean(),
  employeeDiscountLimitPercent: percent,
  managerDiscountLimitPercent: percent,
});

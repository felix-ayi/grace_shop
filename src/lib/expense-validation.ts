import { z } from "zod";

export const expenseSchema = z.object({
  categoryId: z.string().uuid(),
  label: z.string().trim().min(2).max(180),
  amount: z.string().trim().regex(/^\d+$/, "Le montant doit être un nombre entier en FCFA.").refine((v) => Number(v) > 0, "Le montant doit être supérieur à zéro."),
  paymentMethod: z.enum(["CASH", "TMONEY", "FLOOZ"]).default("CASH"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.").refine((v) => {
    const date = new Date(\`\${v}T00:00:00.000Z\`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
  }, "Date invalide."),
  description: z.string().trim().max(1000).optional(),
});

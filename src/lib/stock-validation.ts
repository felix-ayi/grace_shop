import { z } from "zod";

const quantity = z.union([z.string(), z.number()])
  .transform((value) => String(value).trim().replace(",", "."))
  .refine((value) => /^\d+(?:\.\d{1,3})?$/.test(value), "Quantité invalide.")
  .refine((value) => Number(value) > 0, "La quantité doit être supérieure à zéro.");

const unitCost = z.union([z.string(), z.number()])
  .transform((value) => String(value).trim())
  .refine((value) => /^\d+$/.test(value), "Le coût unitaire doit être un montant entier en FCFA.");

export const stockReceiptSchema = z.object({
  reason: z.string().trim().max(500).optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity,
    unitCost: unitCost.optional(),
  })).min(1, "Ajoutez au moins un produit.").max(100),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  type: z.enum(["LOSS", "DAMAGED", "ADJUSTMENT"]),
  quantity,
  direction: z.enum(["INCREASE", "DECREASE"]),
  reason: z.string().trim().min(3, "Le motif est obligatoire.").max(500),
}).refine(
  (value) => value.type === "ADJUSTMENT" || value.direction === "DECREASE",
  "Une perte ou un produit endommagé doit diminuer le stock.",
);

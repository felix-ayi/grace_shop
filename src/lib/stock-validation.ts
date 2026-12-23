import { z } from "zod";

const quantitySchema = z
  .string()
  .trim()
  .regex(/^\d{1,11}(?:\.\d{1,3})?$/, "La quantité doit être positive avec au plus trois décimales.")
  .refine((value) => Number(value) > 0, "La quantité doit être supérieure à zéro.");

const moneySchema = z
  .string()
  .trim()
  .regex(/^\d{1,14}$/, "Le coût unitaire doit être un montant entier en XOF.");

export const stockReceiptSchema = z.object({
  reason: z.string().trim().max(500, "Le motif est trop long.").optional().default(""),
  items: z.array(z.object({
    productId: z.string().uuid("Produit invalide."),
    quantity: quantitySchema,
    unitCost: moneySchema.optional(),
  })).min(1, "Ajoutez au moins un produit.").max(100, "Une réception ne peut pas dépasser 100 lignes."),
}).superRefine((data, context) => {
  const ids = data.items.map((item) => item.productId);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({
      code: "custom",
      path: ["items"],
      message: "Un même produit ne peut apparaître qu’une fois dans une réception.",
    });
  }
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid("Produit invalide."),
  quantity: quantitySchema,
  direction: z.enum(["INCREASE", "DECREASE"]),
  type: z.enum(["LOSS", "DAMAGED", "ADJUSTMENT"]),
  reason: z.string().trim().min(3, "Un motif détaillé est obligatoire.").max(500),
}).superRefine((data, context) => {
  if (data.direction === "INCREASE" && data.type !== "ADJUSTMENT") {
    context.addIssue({ code: "custom", path: ["type"], message: "Une perte ou un produit endommagé doit diminuer le stock." });
  }
});

export type StockReceiptInput = z.infer<typeof stockReceiptSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

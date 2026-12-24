import { z } from "zod";

const quantity = z.string().trim()
  .transform((value) => value.replace(",", "."))
  .refine((value) => /^\d+(?:\.\d{1,3})?$/.test(value) && Number(value) > 0, "Quantité invalide.");

const amount = z.string().trim()
  .refine((value) => /^\d+$/.test(value), "Le montant doit être un nombre entier en FCFA.");

export const checkoutSchema = z.object({
  idempotencyKey: z.string().min(16).max(128),
  customerId: z.string().uuid().nullable().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity,
  })).min(1, "Le panier est vide.").max(100),
  discountAmount: amount.default("0"),
  note: z.string().trim().max(500).optional(),
  payments: z.array(z.object({
    method: z.enum(["CASH", "TMONEY", "FLOOZ"]),
    amount,
    cashReceived: amount.optional(),
  })).min(1, "Ajoutez un paiement.").max(3),
}).superRefine((value, context) => {
  const ids = value.items.map((item) => item.productId);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["items"], message: "Un produit ne peut apparaître qu’une seule fois dans le panier." });
  }
  if (value.payments.some((payment) => payment.method !== "CASH" && payment.cashReceived !== undefined)) {
    context.addIssue({ code: "custom", path: ["payments"], message: "Le montant reçu en espèces ne concerne que les paiements en espèces." });
  }
});

import { z } from "zod";

const quantity = z.string().trim().transform((v) => v.replace(",", "."))
  .refine((v) => /^\d+(?:\.\d{1,3})?$/.test(v) && Number(v) > 0, "Quantité de remboursement invalide.");

export const refundRequestSchema = z.object({
  saleId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
  items: z.array(z.object({ saleItemId: z.string().uuid(), quantity })).min(1).max(100),
});

export const refundProcessSchema = z.object({
  refundId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  paymentMethod: z.enum(["CASH", "TMONEY", "FLOOZ"]).optional(),
  reason: z.string().trim().max(500).optional(),
}).refine((value) => value.decision !== "APPROVE" || Boolean(value.paymentMethod), {
  message: "Choisissez le moyen de remboursement.",
  path: ["paymentMethod"],
});

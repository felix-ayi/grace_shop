import { z } from "zod";

export const mobilePaymentStartSchema = z.object({
  checkout: z.unknown(),
  phoneNumber: z.string().trim().regex(/^(?:\+?228)?[0-9]{8,10}$/, "Numéro togolais invalide."),
});

export type PayGatePaymentStatus = "PAID" | "PENDING" | "EXPIRED" | "FAILED";

/** PayGate /api/v1/status status codes are payment outcomes (not /pay registration codes). */
export function mapPayGatePaymentStatus(value: unknown): PayGatePaymentStatus {
  const status = String(value).toUpperCase();
  if (status === "0" || status === "SUCCESS" || status === "PAID") return "PAID";
  if (status === "2" || status === "PENDING") return "PENDING";
  if (status === "4" || status === "EXPIRED") return "EXPIRED";
  if (status === "6" || status === "CANCELED" || status === "CANCELLED" || status === "FAILED") return "FAILED";
  throw new Error("Statut de paiement PayGate inconnu.");
}

export function payGateNetwork(method: "TMONEY" | "FLOOZ"): "TMONEY" | "FLOOZ" {
  return method;
}

export function isPayGateRegistrationAccepted(value: unknown): boolean {
  return String(value) === "0";
}

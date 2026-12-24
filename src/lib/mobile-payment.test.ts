import { describe, expect, it } from "vitest";
import { isPayGateRegistrationAccepted, mapPayGatePaymentStatus, mobilePaymentStartSchema, payGateNetwork } from "./mobile-payment";

describe("PayGate mobile payment mapping", () => {
  it("maps payment status codes separately from registration status", () => {
    expect(mapPayGatePaymentStatus(0)).toBe("PAID");
    expect(mapPayGatePaymentStatus(2)).toBe("PENDING");
    expect(mapPayGatePaymentStatus(4)).toBe("EXPIRED");
    expect(mapPayGatePaymentStatus(6)).toBe("FAILED");
  });
  it("accepts only registration status zero", () => {
    expect(isPayGateRegistrationAccepted(0)).toBe(true);
    expect(isPayGateRegistrationAccepted(2)).toBe(false);
  });
  it("uses the exact network identifiers required by the API", () => {
    expect(payGateNetwork("TMONEY")).toBe("TMONEY");
    expect(payGateNetwork("FLOOZ")).toBe("FLOOZ");
  });
  it("validates Togolese phone numbers and trims whitespace", () => {
    expect(mobilePaymentStartSchema.safeParse({ checkout: {}, phoneNumber: " 90123456 " }).success).toBe(true);
    expect(mobilePaymentStartSchema.safeParse({ checkout: {}, phoneNumber: "+22890123456" }).success).toBe(true);
    expect(mobilePaymentStartSchema.safeParse({ checkout: {}, phoneNumber: "123" }).success).toBe(false);
  });
  it("rejects unknown provider statuses", () => {
    expect(() => mapPayGatePaymentStatus(99)).toThrow("Statut de paiement PayGate inconnu.");
  });
});

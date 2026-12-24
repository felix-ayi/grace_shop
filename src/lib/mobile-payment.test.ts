import { describe, expect, it } from "vitest";
import { isPayGateRegistrationAccepted, mapPayGatePaymentStatus, payGateNetwork } from "./mobile-payment";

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
  it("rejects unknown provider statuses", () => {
    expect(() => mapPayGatePaymentStatus(99)).toThrow("Statut de paiement PayGate inconnu.");
  });
});

import { describe, expect, it } from "vitest";
import { checkoutSchema } from "./sale-validation";

const productId = "6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21";
const base = {
  idempotencyKey: "checkout-test-key-0001",
  items: [{ productId, quantity: "2" }],
  payments: [{ method: "CASH", amount: "2500", cashReceived: "3000" }],
};

describe("checkout validation", () => {
  it("accepts a valid cash checkout", () => {
    expect(checkoutSchema.safeParse(base).success).toBe(true);
  });
  it("rejects an empty cart", () => {
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false);
  });
  it("rejects duplicate product rows", () => {
    expect(checkoutSchema.safeParse({ ...base, items: [...base.items, ...base.items] }).success).toBe(false);
  });
  it("rejects fractional XOF payment amounts", () => {
    expect(checkoutSchema.safeParse({ ...base, payments: [{ method: "CASH", amount: "2.5" }] }).success).toBe(false);
  });
  it("rejects mobile money payment methods", () => {
    for (const method of ["TMONEY", "FLOOZ"]) {
      expect(checkoutSchema.safeParse({
        ...base,
        payments: [{ method, amount: "2500" }],
      }).success).toBe(false);
    }
  });
});

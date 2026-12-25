import { describe, expect, it } from "vitest";
import { refundRequestSchema, refundProcessSchema } from "./refund-validation";

const base = {
  saleId: "6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21",
  reason: "Article retourné par le client",
  items: [{ saleItemId: "a5c4c2a1-1e56-4d9c-b9d0-2b0a1a7d4c21", quantity: "1" }],
};
describe("refund validation", () => {
  it("accepts a valid refund request", () => expect(refundRequestSchema.safeParse(base).success).toBe(true));
  it("requires a reason and at least one item", () => {
    expect(refundRequestSchema.safeParse({ ...base, reason: "x" }).success).toBe(false);
    expect(refundRequestSchema.safeParse({ ...base, items: [] }).success).toBe(false);
  });
  it("accepts approve and reject decisions", () => {
    expect(refundProcessSchema.safeParse({ refundId: base.saleId, decision: "APPROVE", paymentMethod: "CASH" }).success).toBe(true);
    expect(refundProcessSchema.safeParse({ refundId: base.saleId, decision: "APPROVE" }).success).toBe(false);
    expect(refundProcessSchema.safeParse({ refundId: base.saleId, decision: "REJECT" }).success).toBe(true);
    expect(refundProcessSchema.safeParse({ refundId: base.saleId, decision: "APPROVE", paymentMethod: "TMONEY" }).success).toBe(false);
    expect(refundProcessSchema.safeParse({ refundId: base.saleId, decision: "APPROVE", paymentMethod: "FLOOZ" }).success).toBe(false);
  });
});

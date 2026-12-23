import { describe, expect, it } from "vitest";
import { stockAdjustmentSchema, stockReceiptSchema } from "./stock-validation";

const productId = "d9428888-122b-4a6b-9a7b-1c0a1a0c1234";

describe("stockReceiptSchema", () => {
  it("accepts a receipt without supplier data", () => {
    const result = stockReceiptSchema.safeParse({
      reason: "Réapprovisionnement",
      items: [{ productId, quantity: "12.500", unitCost: "2500" }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects duplicate products and zero quantities", () => {
    expect(stockReceiptSchema.safeParse({
      items: [
        { productId, quantity: "1" },
        { productId, quantity: "2" },
      ],
    }).success).toBe(false);
    expect(stockReceiptSchema.safeParse({
      items: [{ productId, quantity: "0" }],
    }).success).toBe(false);
  });
});

describe("stockAdjustmentSchema", () => {
  it("requires a reason for a stock decrease", () => {
    expect(stockAdjustmentSchema.safeParse({
      productId,
      quantity: "2",
      direction: "DECREASE",
      type: "LOSS",
      reason: "Casse",
    }).success).toBe(true);
    expect(stockAdjustmentSchema.safeParse({
      productId,
      quantity: "2",
      direction: "DECREASE",
      type: "LOSS",
      reason: "x",
    }).success).toBe(false);
  });
});

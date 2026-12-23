import { describe, expect, it } from "vitest";
import { stockAdjustmentSchema, stockReceiptSchema } from "./stock-validation";

const productId = "6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21";

describe("stock operation validation", () => {
  it("accepts a receipt with positive quantity and whole XOF unit cost", () => {
    expect(stockReceiptSchema.safeParse({
      reason: "Réapprovisionnement",
      items: [{ productId, quantity: "2.5", unitCost: "1250" }],
    }).success).toBe(true);
  });

  it("allows omitting unit cost so the service can reuse the current purchase price", () => {
    expect(stockReceiptSchema.safeParse({
      items: [{ productId, quantity: "1.25" }],
    }).success).toBe(true);
  });

  it("rejects zero or negative quantities", () => {
    expect(stockReceiptSchema.safeParse({
      items: [{ productId, quantity: "0", unitCost: "100" }],
    }).success).toBe(false);
    expect(stockReceiptSchema.safeParse({
      items: [{ productId, quantity: "-2", unitCost: "100" }],
    }).success).toBe(false);
  });

  it("rejects fractional XOF unit costs", () => {
    expect(stockReceiptSchema.safeParse({
      items: [{ productId, quantity: "1", unitCost: "12.5" }],
    }).success).toBe(false);
  });

  it("requires a loss or damaged item to decrease stock", () => {
    expect(stockAdjustmentSchema.safeParse({
      productId, type: "LOSS", quantity: "1", direction: "INCREASE", reason: "Erreur",
    }).success).toBe(false);
    expect(stockAdjustmentSchema.safeParse({
      productId, type: "LOSS", quantity: "1", direction: "DECREASE", reason: "Casse",
    }).success).toBe(true);
  });
});

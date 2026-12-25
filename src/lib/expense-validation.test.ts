import { describe, expect, it } from "vitest";
import { expenseSchema } from "./expense-validation";

const base = {
  categoryId: "6b3a5f0e-1f43-4d0e-a8a2-0b0a1a7d4c21",
  label: "Achat de fournitures",
  amount: "12500",
  expenseDate: "2026-12-23",
};
describe("expense validation", () => {
  it("accepts a valid expense", () => expect(expenseSchema.safeParse(base).success).toBe(true));
  it("rejects zero or fractional XOF amounts", () => {
    expect(expenseSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...base, amount: "12.5" }).success).toBe(false);
  });
  it("rejects mobile-money payment methods", () => {
    expect(expenseSchema.safeParse({ ...base, paymentMethod: "TMONEY" }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...base, paymentMethod: "FLOOZ" }).success).toBe(false);
  });
  it("rejects impossible dates", () => expect(expenseSchema.safeParse({ ...base, expenseDate: "2026-02-30" }).success).toBe(false));
});

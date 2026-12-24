import { describe, expect, it } from "vitest";
import { calculateEarnedPoints, calculateCumulativePointsReversal } from "./loyalty";
describe("règles de fidélité", () => {
  it("attribue un point par tranche complète de 1 000 FCFA", () => { expect(calculateEarnedPoints(0)).toBe(0); expect(calculateEarnedPoints(999)).toBe(0); expect(calculateEarnedPoints(1000)).toBe(1); expect(calculateEarnedPoints(2999)).toBe(2); });
  it("ignore les montants invalides", () => { expect(calculateEarnedPoints(-1000)).toBe(0); expect(calculateEarnedPoints(1.5)).toBe(0); });
  it("retire les points au prorata des remboursements cumulés", () => { expect(calculateCumulativePointsReversal(10, 5000, 10000, 0)).toBe(5); expect(calculateCumulativePointsReversal(10, 10000, 10000, 5)).toBe(5); });
  it("évite une double reprise et les montants au-delà du total", () => { expect(calculateCumulativePointsReversal(10, 5000, 10000, 5)).toBe(0); expect(calculateCumulativePointsReversal(10, 15000, 10000, 0)).toBe(10); });
});

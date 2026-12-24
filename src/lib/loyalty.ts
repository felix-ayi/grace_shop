export function calculateEarnedPoints(totalXof: number): number {
  if (!Number.isSafeInteger(totalXof) || totalXof <= 0) return 0;
  return Math.floor(totalXof / 1000);
}

export function calculateCumulativePointsReversal(pointsAwarded: number, refundedAmount: number, saleTotal: number, alreadyReversed: number): number {
  if (pointsAwarded <= 0 || saleTotal <= 0) return 0;
  const target = Math.floor(pointsAwarded * Math.min(Math.max(refundedAmount, 0), saleTotal) / saleTotal);
  return Math.max(0, target - alreadyReversed);
}

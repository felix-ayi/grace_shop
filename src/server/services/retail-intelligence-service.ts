import "server-only";
import { hasPermission } from "@/server/auth/permission-catalog";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { buildRevenueForecast, type RevenueForecast } from "./retail-intelligence";

type DailyRevenueRow = {
  day: string;
  revenue: string;
};

export async function getRetailRevenueForecast(user: AuthenticatedUser): Promise<RevenueForecast> {
  const canReadAll = hasPermission(user.permissions, "sales:read:all");
  const canReadOwn = hasPermission(user.permissions, "sales:read:own");
  if (!canReadAll && !canReadOwn) return buildRevenueForecast([]);

  // Lomé is UTC+00:00: exclude the unfinished current day from the 30-day history.
  const now = new Date();
  const endExclusive = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(endExclusive.getTime() - 30 * 24 * 60 * 60 * 1000);
  const cashierId = canReadAll ? null : user.id;

  const query = [
    "WITH daily_sales AS (",
    "  SELECT (s.\"createdAt\" AT TIME ZONE 'Africa/Lome')::date AS day, SUM(s.\"total\") AS amount",
    "  FROM \"Sale\" s",
    "  WHERE s.\"createdAt\" >= $1 AND s.\"createdAt\" < $2",
    "    AND ($3::uuid IS NULL OR s.\"cashierId\" = $3::uuid)",
    "  GROUP BY 1",
    "), daily_refunds AS (",
    "  SELECT (r.\"processedAt\" AT TIME ZONE 'Africa/Lome')::date AS day, SUM(r.\"amount\") AS amount",
    "  FROM \"Refund\" r JOIN \"Sale\" s ON s.\"id\" = r.\"saleId\"",
    "  WHERE r.\"status\" = 'COMPLETED' AND r.\"processedAt\" >= $1 AND r.\"processedAt\" < $2",
    "    AND ($3::uuid IS NULL OR s.\"cashierId\" = $3::uuid)",
    "  GROUP BY 1",
    ")",
    "SELECT COALESCE(daily_sales.day, daily_refunds.day)::text AS day,",
    "  (COALESCE(daily_sales.amount, 0) - COALESCE(daily_refunds.amount, 0))::text AS revenue",
    "FROM daily_sales FULL OUTER JOIN daily_refunds USING (day) ORDER BY day ASC",
  ].join("\n");

  const rows = await prisma.$queryRawUnsafe<DailyRevenueRow[]>(query, start, endExclusive, cashierId);
  const byDay = new Map<string, number>(rows.map((row): [string, number] => [row.day, Number(row.revenue)]));
  const dailyRevenue: number[] = [];
  for (let offset = 0; offset < 30; offset += 1) {
    const day = new Date(start.getTime() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    dailyRevenue.push(byDay.get(day) ?? 0);
  }
  return buildRevenueForecast(dailyRevenue);
}

import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";

function parseDate(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Date de rapport invalide.");
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error("Date de rapport invalide.");
  return parsed;
}

export async function getReportData(actor: AuthenticatedUser, startInput?: string, endInput?: string) {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const firstOfMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const start = parseDate(startInput, firstOfMonth);
  const end = parseDate(endInput, today);
  if (start > end) throw new Error("La date de début doit précéder la date de fin.");
  const endExclusive = new Date(end.getTime() + 24 * 60 * 60 * 1000);
  if (endExclusive.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) throw new Error("La période du rapport ne peut pas dépasser 366 jours.");

  const canReadAll = actor.permissions.includes("reports:read:partial") || actor.permissions.includes("reports:read:full");
  const canViewExpenses = actor.permissions.includes("expenses:read");
  const canViewProfit = actor.permissions.includes("reports:read:full");
  const saleWhere: Prisma.SaleWhereInput = {
    createdAt: { gte: start, lt: endExclusive },
    status: { in: ["COMPLETED", "PARTIALLY_REFUNDED", "REFUNDED"] },
    ...(canReadAll ? {} : { cashierId: actor.id }),
  };
  const [sales, items, payments, expenses, topProducts] = await Promise.all([
    prisma.sale.aggregate({ where: saleWhere, _sum: { total: true, refundedAmount: true }, _count: { _all: true } }),
    prisma.saleItem.aggregate({ where: { sale: saleWhere }, _sum: { quantity: true } }),
    prisma.payment.groupBy({ by: ["method"], where: { sale: saleWhere }, _sum: { amount: true } }),
    canViewExpenses ? prisma.expense.aggregate({
      where: { expenseDate: { gte: start, lt: endExclusive } },
      _sum: { amount: true },
      _count: { _all: true },
    }) : Promise.resolve(null),
    prisma.saleItem.groupBy({
      by: ["productId", "productName"],
      where: { sale: saleWhere },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 10,
    }),
  ]);

  const grossSales = sales._sum?.total ?? new Decimal(0);
  const refunds = sales._sum?.refundedAmount ?? new Decimal(0);
  const revenue = grossSales.minus(refunds);
  const expenseTotal = expenses?._sum?.amount ?? new Decimal(0);
  return {
    period: { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) },
    canViewExpenses,
    canViewProfit,
    salesCount: sales._count && typeof sales._count !== "boolean" ? sales._count._all ?? 0 : 0,
    grossSales: grossSales.toString(),
    refunds: refunds.toString(),
    revenue: revenue.toString(),
    quantitySold: (items._sum?.quantity ?? new Decimal(0)).toString(),
    expenses: expenses ? expenseTotal.toString() : null,
    expenseCount: expenses?._count && typeof expenses._count !== "boolean" ? expenses._count._all ?? null : null,
    estimatedResult: canViewProfit ? revenue.minus(expenseTotal).toString() : null,
    payments: payments.map((payment) => ({ method: payment.method, amount: (payment._sum?.amount ?? new Decimal(0)).toString() })),
    topProducts: topProducts.map((item) => ({
      id: item.productId, name: item.productName,
      quantity: (item._sum?.quantity ?? new Decimal(0)).toString(),
      revenue: (item._sum?.lineTotal ?? new Decimal(0)).toString(),
    })),
  };
}

export async function exportReportCsv(actor: AuthenticatedUser, start?: string, end?: string) {
  const report = await getReportData(actor, start, end);
  const safe = (value: string) => /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const rows = [
    ["Rapport LA GRÂCE SHOP", ""],
    ["Période", `${report.period.start} au ${report.period.end}`],
    ["Nombre de ventes", String(report.salesCount)],
    ["Chiffre d’affaires brut (FCFA)", report.grossSales],
    ["Remboursements (FCFA)", report.refunds],
    ["Chiffre d’affaires net (FCFA)", report.revenue],
    ["Quantités vendues", report.quantitySold],
    ...(report.canViewExpenses ? [["Dépenses (FCFA)", report.expenses ?? "0"], ["Nombre de dépenses", String(report.expenseCount ?? 0)]] : []),
    ...(report.canViewProfit ? [["Résultat estimé (FCFA)", report.estimatedResult ?? "0"]] : []),
    [],
    ["Moyens de paiement", "Montant (FCFA)"],
    ...report.payments.map((p) => [p.method, p.amount]),
    [],
    ["Meilleurs produits", "Quantité", "Chiffre d’affaires (FCFA)"],
    ...report.topProducts.map((p) => [safe(p.name), p.quantity, p.revenue]),
  ];
  return "\uFEFF" + rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
}

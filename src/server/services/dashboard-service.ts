import "server-only";
import Decimal from "decimal.js";
import { formatXof } from "@/lib/format";
import { prisma } from "../db";
import { hasPermission } from "../auth/permission-catalog";
import type { AuthenticatedUser } from "../auth/session";
import {
  toDateKey,
  type DashboardDateRange,
} from "./dashboard-period";

type Delta = {
  value: string;
  direction: "up" | "down" | "flat" | "new";
};

type Metric = {
  value: string;
  delta: Delta;
};

type RawAmount = {
  amount: string | null;
};

type RawTrend = {
  dayOffset: number;
  currentSales: string | null;
  currentRefunds: string | null;
  previousSales: string | null;
  previousRefunds: string | null;
  currentSalesCount: string | null;
  previousSalesCount: string | null;
  currentQuantity: string | null;
  previousQuantity: string | null;
};

type RawCategory = {
  name: string;
  colorHex: string | null;
  amount: string;
};

type RawProduct = {
  id: string;
  name: string;
  amount: string;
  quantity: string;
};

type RawEmployee = {
  id: string;
  name: string;
  count: number;
  amount: string;
};

type PeriodTotals = {
  revenue: Decimal;
  salesCount: number;
  quantity: Decimal;
  refunds: Decimal;
  expenses: Decimal | null;
  result: Decimal | null;
};

export type DashboardData = {
  hasActivity: boolean;
  isEmployee: boolean;
  canViewFinancials: boolean;
  canViewExpenses: boolean;
  canViewStock: boolean;
  canViewStockAlerts: boolean;
  canViewTeam: boolean;
  canViewAudit: boolean;
  revenue: Metric;
  salesCount: Metric;
  quantity: Metric;
  expenses: Metric | null;
  result: Metric | null;
  stockValue: string | null;
  trend: {
    label: string;
    dayOffset: number;
    currentValue: number;
    currentLabel: string;
    previousValue: number;
    previousLabel: string;
    currentSalesCount: number;
    previousSalesCount: number;
    currentQuantity: number;
    previousQuantity: number;
  }[];
  categories: { name: string; color: string; value: number; label: string }[];
  payments: { method: string; value: number; label: string }[];
  topProducts: { id: string; name: string; value: number; label: string; quantity: string }[];
  employees: { id: string; name: string; count: number; value: number; label: string }[];
  stockAlerts: {
    id: string;
    name: string;
    reference: string;
    quantity: string;
    isOutOfStock: boolean;
  }[];
  recentSales: {
    id: string;
    receiptNumber: string;
    time: string;
    cashier: string;
    amount: string;
    paymentMethods: string[];
    status: string;
  }[];
  recentActivity: { id: string; description: string; time: string }[];
};

const DATE_FORMATTER = new Intl.DateTimeFormat("fr-TG", {
  timeZone: "Africa/Lome",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const TIME_FORMATTER = new Intl.DateTimeFormat("fr-TG", {
  timeZone: "Africa/Lome",
  hour: "2-digit",
  minute: "2-digit",
});

function decimal(value: { toString(): string } | string | null | undefined): Decimal {
  return new Decimal(value?.toString() ?? "0");
}

function toChartValue(value: Decimal): number {
  const chartValue = value.toNumber();

  if (!Number.isFinite(chartValue)) {
    throw new Error("Un montant dépasse la plage représentable par le graphique.");
  }

  return chartValue;
}

function deltaFor(current: Decimal, previous: Decimal): Delta {
  if (previous.isZero()) {
    return current.isZero()
      ? { value: "0,0\u00a0%", direction: "flat" }
      : { value: "Nouvelle activité", direction: "new" };
  }

  const change = current
    .minus(previous)
    .dividedBy(previous.abs())
    .times(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP);

  return {
    value: `${change.toFixed(1).replace(".", ",")}\u00a0%`,
    direction: change.isPositive()
      ? "up"
      : change.isNegative()
        ? "down"
        : "flat",
  };
}

function dateFilter(range: DashboardDateRange) {
  return { gte: range.start, lt: range.endExclusive };
}

function cashierScope(cashierId: string | null) {
  return cashierId ? { cashierId } : {};
}

async function grossResultForPeriod(
  range: DashboardDateRange,
  cashierId: string | null,
): Promise<Decimal> {
  const rows = await prisma.$queryRaw<RawAmount[]>`
    SELECT (
      COALESCE((
        SELECT SUM(i."lineTotal" - (i."unitCost" * i."quantity"))
        FROM "SaleItem" i
        JOIN "Sale" s ON s."id" = i."saleId"
        WHERE s."createdAt" >= ${range.start}
          AND s."createdAt" < ${range.endExclusive}
          AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      ), 0)
      - COALESCE((
        SELECT SUM(r."amount")
        FROM "Refund" r
        JOIN "Sale" s ON s."id" = r."saleId"
        WHERE r."status" = 'COMPLETED'
          AND r."processedAt" >= ${range.start}
          AND r."processedAt" < ${range.endExclusive}
          AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      ), 0)
      + COALESCE((
        SELECT SUM(m."quantity" * i."unitCost")
        FROM "StockMovement" m
        JOIN "RefundItem" ri ON ri."id" = m."refundItemId"
        JOIN "Refund" r ON r."id" = ri."refundId"
        JOIN "SaleItem" i ON i."id" = ri."saleItemId"
        JOIN "Sale" s ON s."id" = r."saleId"
        WHERE m."type" = 'RETURN'
          AND r."status" = 'COMPLETED'
          AND m."occurredAt" >= ${range.start}
          AND m."occurredAt" < ${range.endExclusive}
          AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      ), 0)
    )::text AS amount
  `;

  if (rows.length !== 1) {
    throw new Error("Le calcul du résultat du tableau de bord a échoué.");
  }

  return new Decimal(rows[0].amount ?? "0");
}

async function periodTotals(
  range: DashboardDateRange,
  cashierId: string | null,
  canReadSales: boolean,
  canViewExpenses: boolean,
  canViewFinancials: boolean,
): Promise<PeriodTotals> {
  if (!canReadSales) {
    const expenses = canViewExpenses
      ? await prisma.expense.aggregate({
          where: { expenseDate: dateFilter(range) },
          _sum: { amount: true },
        })
      : null;

    return {
      revenue: new Decimal(0),
      salesCount: 0,
      quantity: new Decimal(0),
      refunds: new Decimal(0),
      expenses: expenses ? decimal(expenses._sum.amount) : null,
      result: null,
    };
  }

  const salesFilter = dateFilter(range);
  const saleWhere = {
    createdAt: salesFilter,
    ...cashierScope(cashierId),
  };
  const relatedSaleFilter = {
    is: {
      createdAt: salesFilter,
      ...cashierScope(cashierId),
    },
  };
  const refundWhere = {
    status: "COMPLETED" as const,
    processedAt: salesFilter,
    sale: { is: cashierScope(cashierId) },
  };
  const expensesPromise = canViewExpenses
    ? prisma.expense.aggregate({
        where: { expenseDate: salesFilter },
        _sum: { amount: true },
      })
    : Promise.resolve(null);
  const resultPromise = canViewFinancials && canViewExpenses
    ? grossResultForPeriod(range, cashierId)
    : Promise.resolve(null);

  const [sales, items, refunds, expenses, result] = await Promise.all([
    prisma.sale.aggregate({
      where: saleWhere,
      _sum: { total: true },
      _count: { _all: true },
    }),
    prisma.saleItem.aggregate({
      where: { sale: relatedSaleFilter },
      _sum: { quantity: true },
    }),
    prisma.refund.aggregate({
      where: refundWhere,
      _sum: { amount: true },
    }),
    expensesPromise,
    resultPromise,
  ]);
  const refunded = decimal(refunds._sum.amount);
  const revenue = decimal(sales._sum.total).minus(refunded);

  return {
    revenue,
    salesCount: sales._count._all,
    quantity: decimal(items._sum.quantity),
    refunds: refunded,
    expenses: expenses ? decimal(expenses._sum.amount) : null,
    result,
  };
}

async function trendForPeriod(
  range: DashboardDateRange,
  cashierId: string | null,
): Promise<DashboardData["trend"]> {
  const rows = await prisma.$queryRaw<RawTrend[]>`
    WITH current_sales AS (
      SELECT
        (s."createdAt" AT TIME ZONE 'Africa/Lome')::date - ${range.start}::date AS day_offset,
        SUM(s."total") AS amount,
        COUNT(*) AS sale_count
      FROM "Sale" s
      WHERE s."createdAt" >= ${range.start}
        AND s."createdAt" < ${range.endExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    previous_sales AS (
      SELECT
        (s."createdAt" AT TIME ZONE 'Africa/Lome')::date - ${range.comparisonStart}::date AS day_offset,
        SUM(s."total") AS amount,
        COUNT(*) AS sale_count
      FROM "Sale" s
      WHERE s."createdAt" >= ${range.comparisonStart}
        AND s."createdAt" < ${range.comparisonEndExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    current_quantities AS (
      SELECT
        (s."createdAt" AT TIME ZONE 'Africa/Lome')::date - ${range.start}::date AS day_offset,
        SUM(i."quantity") AS quantity
      FROM "SaleItem" i
      JOIN "Sale" s ON s."id" = i."saleId"
      WHERE s."createdAt" >= ${range.start}
        AND s."createdAt" < ${range.endExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    previous_quantities AS (
      SELECT
        (s."createdAt" AT TIME ZONE 'Africa/Lome')::date - ${range.comparisonStart}::date AS day_offset,
        SUM(i."quantity") AS quantity
      FROM "SaleItem" i
      JOIN "Sale" s ON s."id" = i."saleId"
      WHERE s."createdAt" >= ${range.comparisonStart}
        AND s."createdAt" < ${range.comparisonEndExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    current_refunds AS (
      SELECT
        (r."processedAt" AT TIME ZONE 'Africa/Lome')::date - ${range.start}::date AS day_offset,
        SUM(r."amount") AS amount
      FROM "Refund" r
      JOIN "Sale" s ON s."id" = r."saleId"
      WHERE r."status" = 'COMPLETED'
        AND r."processedAt" >= ${range.start}
        AND r."processedAt" < ${range.endExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    previous_refunds AS (
      SELECT
        (r."processedAt" AT TIME ZONE 'Africa/Lome')::date - ${range.comparisonStart}::date AS day_offset,
        SUM(r."amount") AS amount
      FROM "Refund" r
      JOIN "Sale" s ON s."id" = r."saleId"
      WHERE r."status" = 'COMPLETED'
        AND r."processedAt" >= ${range.comparisonStart}
        AND r."processedAt" < ${range.comparisonEndExclusive}
        AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
      GROUP BY 1
    ),
    offsets AS (
      SELECT day_offset FROM current_sales
      UNION
      SELECT day_offset FROM previous_sales
      UNION
      SELECT day_offset FROM current_quantities
      UNION
      SELECT day_offset FROM previous_quantities
      UNION
      SELECT day_offset FROM current_refunds
      UNION
      SELECT day_offset FROM previous_refunds
    )
    SELECT
      offsets.day_offset AS "dayOffset",
      current_sales.amount::text AS "currentSales",
      current_refunds.amount::text AS "currentRefunds",
      previous_sales.amount::text AS "previousSales",
      previous_refunds.amount::text AS "previousRefunds",
      current_sales.sale_count::text AS "currentSalesCount",
      previous_sales.sale_count::text AS "previousSalesCount",
      current_quantities.quantity::text AS "currentQuantity",
      previous_quantities.quantity::text AS "previousQuantity"
    FROM offsets
    LEFT JOIN current_sales USING (day_offset)
    LEFT JOIN current_quantities USING (day_offset)
    LEFT JOIN current_refunds USING (day_offset)
    LEFT JOIN previous_sales USING (day_offset)
    LEFT JOIN previous_quantities USING (day_offset)
    LEFT JOIN previous_refunds USING (day_offset)
    ORDER BY offsets.day_offset
  `;

  return rows.map((row) => {
    const current = decimal(row.currentSales).minus(decimal(row.currentRefunds));
    const previous = decimal(row.previousSales).minus(decimal(row.previousRefunds));
    const currentDate = new Date(
      range.start.getTime() + row.dayOffset * 24 * 60 * 60 * 1000,
    );

    return {
      label: toDateKey(currentDate),
      dayOffset: row.dayOffset,
      currentValue: toChartValue(current),
      currentLabel: formatXof(current),
      previousValue: toChartValue(previous),
      previousLabel: formatXof(previous),
      currentSalesCount: decimal(row.currentSalesCount).toNumber(),
      previousSalesCount: decimal(row.previousSalesCount).toNumber(),
      currentQuantity: toChartValue(decimal(row.currentQuantity)),
      previousQuantity: toChartValue(decimal(row.previousQuantity)),
    };
  });
}

async function categoryBreakdown(
  range: DashboardDateRange,
  cashierId: string | null,
): Promise<DashboardData["categories"]> {
  const rows = await prisma.$queryRaw<RawCategory[]>`
    SELECT c."name", c."colorHex", SUM(i."lineTotal")::text AS amount
    FROM "SaleItem" i
    JOIN "Sale" s ON s."id" = i."saleId"
    JOIN "Product" p ON p."id" = i."productId"
    JOIN "Category" c ON c."id" = p."categoryId"
    WHERE s."createdAt" >= ${range.start}
      AND s."createdAt" < ${range.endExclusive}
      AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
    GROUP BY c."id", c."name", c."colorHex"
    ORDER BY SUM(i."lineTotal") DESC
    LIMIT 8
  `;
  const colors = [
    "var(--navy)",
    "var(--gold)",
    "var(--ok)",
    "var(--info)",
    "var(--warn)",
    "var(--danger)",
  ];

  return rows.map((row, index) => {
    const amount = new Decimal(row.amount);
    const customColor =
      row.colorHex && /^#[0-9A-Fa-f]{6}$/.test(row.colorHex)
        ? row.colorHex
        : colors[index % colors.length];

    return {
      name: row.name,
      color: customColor,
      value: toChartValue(amount),
      label: formatXof(amount),
    };
  });
}

async function topProducts(
  range: DashboardDateRange,
  cashierId: string | null,
): Promise<DashboardData["topProducts"]> {
  const rows = await prisma.$queryRaw<RawProduct[]>`
    SELECT i."productId" AS id, i."productName" AS name,
      SUM(i."lineTotal")::text AS amount, SUM(i."quantity")::text AS quantity
    FROM "SaleItem" i
    JOIN "Sale" s ON s."id" = i."saleId"
    WHERE s."createdAt" >= ${range.start}
      AND s."createdAt" < ${range.endExclusive}
      AND (${cashierId}::uuid IS NULL OR s."cashierId" = ${cashierId}::uuid)
    GROUP BY i."productId", i."productName"
    ORDER BY SUM(i."lineTotal") DESC
    LIMIT 5
  `;

  return rows.map((row) => {
    const amount = new Decimal(row.amount);

    return {
      id: row.id,
      name: row.name,
      value: toChartValue(amount),
      label: formatXof(amount),
      quantity: row.quantity,
    };
  });
}

async function employeePerformance(
  range: DashboardDateRange,
): Promise<DashboardData["employees"]> {
  const rows = await prisma.$queryRaw<RawEmployee[]>`
    SELECT u."id", u."fullName" AS name, COUNT(s."id")::int AS count,
      COALESCE(SUM(s."total"), 0)::text AS amount
    FROM "Sale" s
    JOIN "User" u ON u."id" = s."cashierId"
    WHERE s."createdAt" >= ${range.start}
      AND s."createdAt" < ${range.endExclusive}
    GROUP BY u."id", u."fullName"
    ORDER BY SUM(s."total") DESC
    LIMIT 5
  `;

  return rows.map((row) => {
    const amount = new Decimal(row.amount);

    return {
      id: row.id,
      name: row.name,
      count: row.count,
      value: toChartValue(amount),
      label: formatXof(amount),
    };
  });
}

function paymentLabel(method: string): string {
  const labels: Record<string, string> = {
    CASH: "Espèces",
    TMONEY: "TMoney",
    FLOOZ: "Flooz",
  };

  return labels[method] ?? "Autre";
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    COMPLETED: "Terminée",
    PARTIALLY_REFUNDED: "Partiellement remboursée",
    REFUNDED: "Remboursée",
  };

  return labels[status] ?? "Statut inconnu";
}

function activityLabel(action: string, entityType: string): string {
  const knownActions: Record<string, string> = {
    ACCOUNT_BOOTSTRAP: "Création du compte administrateur",
  };
  const knownEntities: Record<string, string> = {
    User: "un compte",
    Product: "un produit",
    Sale: "une vente",
    StockMovement: "un mouvement de stock",
    Expense: "une dépense",
  };
  const actionLabel =
    knownActions[action] ??
    action.toLocaleLowerCase("fr-TG").replaceAll("_", " ");

  return `${actionLabel} · ${knownEntities[entityType] ?? "une opération"}`;
}

export async function getDashboardData(
  user: AuthenticatedUser,
  range: DashboardDateRange,
): Promise<DashboardData> {
  const canViewFinancials = hasPermission(
    user.permissions,
    "dashboard:financial",
  ) && hasPermission(user.permissions, "products:cost:read");
  const canViewExpenses = hasPermission(user.permissions, "expenses:read");
  const canViewStock = hasPermission(user.permissions, "stock:read");
  const canViewStockAlerts = canViewStock;
  const canViewTeam = hasPermission(user.permissions, "sales:read:all");
  const canReadOwnSales = hasPermission(user.permissions, "sales:read:own");
  const canReadSales = canViewTeam || canReadOwnSales;
  const canViewAudit = hasPermission(user.permissions, "audit:read");
  const cashierId = canViewTeam ? null : user.id;
  const previousRange: DashboardDateRange = {
    ...range,
    start: range.comparisonStart,
    endExclusive: range.comparisonEndExclusive,
  };

  const [
    current,
    previous,
    trend,
    categories,
    paymentGroups,
    products,
    employees,
    stockProducts,
    sales,
    auditEntries,
    stockRows,
    productCount,
  ] = await Promise.all([
    periodTotals(
      range,
      cashierId,
      canReadSales,
      canViewExpenses,
      canViewFinancials,
    ),
    periodTotals(
      previousRange,
      cashierId,
      canReadSales,
      canViewExpenses,
      canViewFinancials,
    ),
    canReadSales ? trendForPeriod(range, cashierId) : Promise.resolve([]),
    canReadSales ? categoryBreakdown(range, cashierId) : Promise.resolve([]),
    canReadSales
      ? prisma.payment.groupBy({
      by: ["method"],
      where: {
        sale: {
          is: {
            createdAt: dateFilter(range),
            ...cashierScope(cashierId),
          },
        },
      },
      _sum: { amount: true },
        })
      : Promise.resolve([]),
    canReadSales ? topProducts(range, cashierId) : Promise.resolve([]),
    canViewTeam ? employeePerformance(range) : Promise.resolve([]),
    canViewStockAlerts
      ? prisma.product.findMany({
          where: {
            isActive: true,
            archivedAt: null,
            alertThreshold: { gt: 0 },
            quantityOnHand: { lte: prisma.product.fields.alertThreshold },
          },
          orderBy: [{ quantityOnHand: "asc" }, { name: "asc" }],
          take: 6,
          select: {
            id: true,
            name: true,
            reference: true,
            quantityOnHand: true,
          },
        })
      : Promise.resolve([]),
    canReadSales
        ? prisma.sale.findMany({
      where: {
        createdAt: dateFilter(range),
        ...cashierScope(cashierId),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 6,
      select: {
        id: true,
        createdAt: true,
        total: true,
        status: true,
        receipt: { select: { number: true } },
        cashier: { select: { fullName: true } },
        payments: { select: { method: true } },
      },
        })
      : Promise.resolve([]),
    canViewAudit
      ? prisma.auditLog.findMany({
          orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
          take: 5,
          select: {
            id: true,
            action: true,
            entityType: true,
            occurredAt: true,
          },
        })
      : Promise.resolve([]),
    canViewFinancials
      ? prisma.$queryRaw<RawAmount[]>`
          SELECT COALESCE(SUM(p."quantityOnHand" * p."purchasePrice"), 0)::text AS amount
          FROM "Product" p
          WHERE p."isActive" = true AND p."archivedAt" IS NULL
        `
      : Promise.resolve([]),
    canViewFinancials
      ? prisma.product.count({
          where: { isActive: true, archivedAt: null },
        })
      : Promise.resolve(0),
  ]);

  const currentResult = current.result;
  const previousResult = previous.result;
  const currentExpenses = current.expenses;
  const previousExpenses = previous.expenses;
  const netCurrentResult =
    currentResult === null || currentExpenses === null
      ? null
      : currentResult.minus(currentExpenses);
  const netPreviousResult =
    previousResult === null || previousExpenses === null
      ? null
      : previousResult.minus(previousExpenses);
  const payments = paymentGroups.map((group) => {
    const amount = decimal(group._sum.amount);

    return {
      method: paymentLabel(group.method),
      value: toChartValue(amount),
      label: formatXof(amount),
    };
  });
  const stockValue =
    canViewFinancials && productCount > 0
      ? new Decimal(stockRows[0]?.amount ?? "0").toString()
      : null;
  const hasActivity =
    current.salesCount > 0 ||
    !current.refunds.isZero() ||
    (current.expenses !== null && !current.expenses.isZero());

  return {
    hasActivity,
    isEmployee: !canViewTeam,
    canViewFinancials,
    canViewExpenses,
    canViewStock,
    canViewStockAlerts,
    canViewTeam,
    canViewAudit,
    revenue: {
      value: current.revenue.toString(),
      delta: deltaFor(current.revenue, previous.revenue),
    },
    salesCount: {
      value: String(current.salesCount),
      delta: deltaFor(
        new Decimal(current.salesCount),
        new Decimal(previous.salesCount),
      ),
    },
    quantity: {
      value: current.quantity.toString(),
      delta: deltaFor(current.quantity, previous.quantity),
    },
    expenses:
      current.expenses !== null && previous.expenses !== null
      ? {
          value: current.expenses.toString(),
          delta: deltaFor(current.expenses, previous.expenses),
        }
      : null,
    result:
      netCurrentResult !== null && netPreviousResult !== null
        ? {
            value: netCurrentResult.toString(),
            delta: deltaFor(netCurrentResult, netPreviousResult),
          }
        : null,
    stockValue,
    trend,
    categories: categories.map((item) => ({
      name: item.name,
      color: item.color,
      value: item.value,
      label: item.label,
    })),
    payments,
    topProducts: products,
    employees,
    stockAlerts: stockProducts.map((product) => ({
      id: product.id,
      name: product.name,
      reference: product.reference,
      quantity: product.quantityOnHand.toString(),
      isOutOfStock: product.quantityOnHand.isZero(),
    })),
    recentSales: sales.map((sale) => ({
      id: sale.id,
      receiptNumber: sale.receipt?.number
        ? `#${sale.receipt.number.toString().padStart(6, "0")}`
        : "Reçu manquant",
      time: TIME_FORMATTER.format(sale.createdAt),
      cashier: canViewTeam ? sale.cashier.fullName : "Vous",
      amount: formatXof(decimal(sale.total)),
      paymentMethods: [...new Set(sale.payments.map(({ method }) => paymentLabel(method)))],
      status: statusLabel(sale.status),
    })),
    recentActivity: auditEntries.map((entry) => ({
      id: entry.id,
      description: activityLabel(entry.action, entry.entityType),
      time: `${DATE_FORMATTER.format(entry.occurredAt)} · ${TIME_FORMATTER.format(entry.occurredAt)}`,
    })),
  };
}

export function formatDashboardDate(date: Date): string {
  return DATE_FORMATTER.format(date);
}

import { z } from "zod";

export const DASHBOARD_PERIODS = [
  "today",
  "yesterday",
  "last7Days",
  "thisMonth",
  "lastMonth",
  "custom",
] as const;

export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

export type DashboardDateRange = {
  period: DashboardPeriod;
  start: Date;
  endExclusive: Date;
  comparisonStart: Date;
  comparisonEndExclusive: Date;
  dayCount: number;
  label: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  });

const searchSchema = z.object({
  period: z.enum(DASHBOARD_PERIODS).optional(),
  start: dateKeySchema.optional(),
  end: dateKeySchema.optional(),
});

export type DashboardSearchParams = {
  period?: string | string[];
  start?: string | string[];
  end?: string | string[];
};

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value.length === 1 ? value[0] : undefined;
  }

  return value;
}

function dateKeyInLome(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function midnightInLome(dateKey: string): Date {
  // Lomé uses UTC+00:00; UTC midnight is therefore the local business-day boundary.
  return new Date(`${dateKey}T00:00:00.000Z`);
}

function addDays(date: Date, count: number): Date {
  return new Date(date.getTime() + count * DAY_MS);
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildRange(
  period: DashboardPeriod,
  start: Date,
  endExclusive: Date,
  label: string,
): DashboardDateRange {
  const dayCount = (endExclusive.getTime() - start.getTime()) / DAY_MS;

  if (!Number.isInteger(dayCount) || dayCount < 1) {
    throw new Error("La période du tableau de bord est invalide.");
  }

  return {
    period,
    start,
    endExclusive,
    comparisonStart: addDays(start, -dayCount),
    comparisonEndExclusive: start,
    dayCount,
    label,
  };
}

function currentMonthStart(date: Date): Date {
  const todayKey = dateKeyInLome(date);
  const [year, month] = todayKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

function rangeForPeriod(period: DashboardPeriod, referenceDate: Date): DashboardDateRange {
  const today = midnightInLome(dateKeyInLome(referenceDate));

  switch (period) {
    case "today":
      return buildRange(period, today, addDays(today, 1), "Aujourd’hui");
    case "yesterday": {
      const start = addDays(today, -1);
      return buildRange(period, start, today, "Hier");
    }
    case "last7Days": {
      const start = addDays(today, -6);
      return buildRange(period, start, addDays(today, 1), "7 derniers jours");
    }
    case "thisMonth": {
      const start = currentMonthStart(referenceDate);
      const [year, month] = dateKeyInLome(referenceDate).split("-").map(Number);
      const endExclusive = new Date(Date.UTC(year, month, 1));
      return buildRange(period, start, endExclusive, "Ce mois");
    }
    case "lastMonth": {
      const thisMonth = currentMonthStart(referenceDate);
      const [year, month] = dateKeyInLome(referenceDate).split("-").map(Number);
      const start = new Date(Date.UTC(year, month - 2, 1));
      return buildRange(period, start, thisMonth, "Mois dernier");
    }
    case "custom":
      throw new Error("Une période personnalisée nécessite ses deux dates.");
  }
}

export function resolveDashboardRange(
  params: DashboardSearchParams,
  referenceDate = new Date(),
): { range: DashboardDateRange; invalidFilter: boolean } {
  const rawPeriod = firstParam(params.period);
  const rawStart = firstParam(params.start);
  const rawEnd = firstParam(params.end);
  const hasDuplicate =
    (Array.isArray(params.period) && params.period.length !== 1) ||
    (Array.isArray(params.start) && params.start.length !== 1) ||
    (Array.isArray(params.end) && params.end.length !== 1);
  const parsed = searchSchema.safeParse({
    period: rawPeriod,
    start: rawStart,
    end: rawEnd,
  });

  if (!parsed.success || hasDuplicate) {
    return {
      range: rangeForPeriod("today", referenceDate),
      invalidFilter: true,
    };
  }

  const period = parsed.data.period ?? "today";

  if (period !== "custom") {
    return { range: rangeForPeriod(period, referenceDate), invalidFilter: false };
  }

  const { start, end } = parsed.data;

  if (!start || !end || start > end) {
    return {
      range: rangeForPeriod("today", referenceDate),
      invalidFilter: true,
    };
  }

  const customStart = midnightInLome(start);
  const customEndExclusive = addDays(midnightInLome(end), 1);

  return {
    range: buildRange(
      period,
      customStart,
      customEndExclusive,
      `${start} – ${end}`,
    ),
    invalidFilter: false,
  };
}

export function toDateKey(date: Date): string {
  return dateKey(date);
}

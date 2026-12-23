"use client";

import { useState } from "react";
import type { DashboardPeriod } from "@/server/services/dashboard-period";

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: "today", label: "Aujourd’hui" },
  { value: "yesterday", label: "Hier" },
  { value: "last7Days", label: "7 derniers jours" },
  { value: "thisMonth", label: "Ce mois" },
  { value: "lastMonth", label: "Mois dernier" },
  { value: "custom", label: "Personnalisée" },
];

export default function DashboardPeriodFilter({
  selectedPeriod,
  customStart,
  customEnd,
}: {
  selectedPeriod: DashboardPeriod;
  customStart: string;
  customEnd: string;
}) {
  const [period, setPeriod] = useState(selectedPeriod);

  function handlePeriodChange(value: string) {
    const option = PERIOD_OPTIONS.find((item) => item.value === value);
    if (option) {
      setPeriod(option.value);
    }
  }

  return (
    <form className="period-filter" action="/app" method="get">
      <label htmlFor="dashboard-period">Période</label>
      <div className="period-controls">
        <select
          id="dashboard-period"
          name="period"
          value={period}
          onChange={(event) => handlePeriodChange(event.target.value)}
        >
          {PERIOD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button type="submit">Appliquer</button>
      </div>
      <details className="custom-date-details" open={period === "custom"}>
        <summary>Choisir des dates personnalisées</summary>
        <div className="custom-date-fields">
          <label>
            Du
            <input
              type="date"
              name="start"
              defaultValue={customStart}
              disabled={period !== "custom"}
            />
          </label>
          <label>
            Au
            <input
              type="date"
              name="end"
              defaultValue={customEnd}
              disabled={period !== "custom"}
            />
          </label>
        </div>
      </details>
    </form>
  );
}

"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatXof } from "@/lib/format";
import type { DashboardData } from "@/server/services/dashboard-service";

type DashboardChartProps = Pick<
  DashboardData,
  "trend" | "categories" | "payments" | "topProducts" | "employees" | "canViewTeam"
> & {
  rangeStart: string;
  rangeDayCount: number;
};

const PAYMENT_COLORS = ["var(--ok)", "var(--info)", "var(--warn)"];
const DAY_MS = 24 * 60 * 60 * 1000;

function axisDate(value: string): string {
  return new Date(`${value}T00:00:00.000Z`).toLocaleDateString("fr-TG", {
    timeZone: "Africa/Lome",
    day: "numeric",
    month: "short",
  });
}

function axisDateAtOffset(start: string, offset: number): string {
  const timestamp = Date.parse(`${start}T00:00:00.000Z`) + offset * DAY_MS;
  return axisDate(new Date(timestamp).toISOString().slice(0, 10));
}

function compactXof(value: number): string {
  return new Intl.NumberFormat("fr-TG", {
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(value);
}

function ChartEmpty({ children }: { children: string }) {
  return (
    <p className="chart-empty" role="status">
      {children}
    </p>
  );
}

export function MiniSparkline({
  values,
  color = "var(--navy)",
}: {
  values: number[];
  color?: string;
}) {
  if (values.length < 2) {
    return null;
  }

  const data = values.map((value, index) => ({ index, value }));

  return (
    <div className="mini-chart" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} accessibilityLayer>
          <Line
            dataKey="value"
            type="monotone"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function DashboardCharts({
  trend,
  categories,
  payments,
  topProducts,
  employees,
  canViewTeam,
  rangeStart,
  rangeDayCount,
}: DashboardChartProps) {
  const trendDomain: [number, number] =
    rangeDayCount === 1 ? [-0.5, 0.5] : [0, rangeDayCount - 1];

  return (
    <>
      <div className="dashboard-primary-charts">
        <article className="dashboard-card chart-card chart-trend">
          <div className="dashboard-card-heading">
            <div>
              <h2>Évolution des ventes</h2>
              <p>Montants nets, remboursements déduits</p>
            </div>
            <span className="chart-unit">FCFA</span>
          </div>
          {trend.length === 0 ? (
            <ChartEmpty>Aucune vente sur cette période.</ChartEmpty>
          ) : (
            <>
              <div className="chart-canvas">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} accessibilityLayer>
                    <defs>
                      <linearGradient id="salesCurrent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--navy)" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="var(--navy)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis
                      type="number"
                      dataKey="dayOffset"
                      domain={trendDomain}
                      tickFormatter={(offset) =>
                        axisDateAtOffset(rangeStart, Number(offset))
                      }
                      minTickGap={24}
                    />
                    <YAxis
                      width={52}
                      tickFormatter={compactXof}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      wrapperClassName="dashboard-chart-tooltip"
                      labelFormatter={(offset) =>
                        axisDateAtOffset(rangeStart, Number(offset))
                      }
                      formatter={(value) => formatXof(String(value ?? 0))}
                    />
                    <Area
                      dataKey="previousValue"
                      name="Période précédente"
                      type="monotone"
                      stroke="var(--text-muted)"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      fill="transparent"
                      connectNulls
                      dot={trend.length === 1 ? { r: 3 } : false}
                    />
                    <Area
                      dataKey="currentValue"
                      name="Période choisie"
                      type="monotone"
                      stroke="var(--navy)"
                      strokeWidth={2.5}
                      fill="url(#salesCurrent)"
                      connectNulls
                      dot={trend.length === 1 ? { r: 3 } : false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="legend-dot legend-current" aria-hidden="true" />
                  Période choisie
                </span>
                <span>
                  <i className="legend-dot legend-previous" aria-hidden="true" />
                  Période précédente
                </span>
              </div>
            </>
          )}
        </article>

        <article className="dashboard-card chart-card">
          <div className="dashboard-card-heading">
            <div>
              <h2>Ventes par catégorie</h2>
              <p>Répartition des articles vendus</p>
            </div>
          </div>
          {categories.length === 0 ? (
            <ChartEmpty>Aucune catégorie vendue sur cette période.</ChartEmpty>
          ) : (
            <>
              <div className="chart-canvas chart-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart accessibilityLayer>
                    <Pie
                      data={categories}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="57%"
                      outerRadius="82%"
                      paddingAngle={2}
                      stroke="var(--surface)"
                    >
                      {categories.map((category) => (
                        <Cell key={category.name} fill={category.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperClassName="dashboard-chart-tooltip"
                      formatter={(value) => formatXof(String(value ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="chart-legend-list">
                {categories.map((category) => (
                  <li key={category.name}>
                    <span className="legend-category">
                      <svg
                        className="legend-swatch"
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        aria-hidden="true"
                      >
                        <circle cx="5" cy="5" r="5" fill={category.color} />
                      </svg>
                      {category.name}
                    </span>
                    <strong>{category.label}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <article className="dashboard-card chart-card">
          <div className="dashboard-card-heading">
            <div>
              <h2>Moyens de paiement</h2>
              <p>Versements ventilés par moyen</p>
            </div>
          </div>
          {payments.length === 0 ? (
            <ChartEmpty>Aucun encaissement sur cette période.</ChartEmpty>
          ) : (
            <>
              <div className="chart-canvas chart-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart accessibilityLayer>
                    <Pie
                      data={payments}
                      dataKey="value"
                      nameKey="method"
                      innerRadius="57%"
                      outerRadius="82%"
                      paddingAngle={2}
                      stroke="var(--surface)"
                    >
                      {payments.map((payment, index) => (
                        <Cell
                          key={payment.method}
                          fill={PAYMENT_COLORS[index % PAYMENT_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperClassName="dashboard-chart-tooltip"
                      formatter={(value) => formatXof(String(value ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="chart-legend-list">
                {payments.map((payment, index) => (
                  <li key={payment.method}>
                    <span className="legend-category">
                      <svg
                        className="legend-swatch"
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        aria-hidden="true"
                      >
                        <circle
                          cx="5"
                          cy="5"
                          r="5"
                          fill={PAYMENT_COLORS[index % PAYMENT_COLORS.length]}
                        />
                      </svg>
                      {payment.method}
                    </span>
                    <strong>{payment.label}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
      </div>

      <div className="dashboard-secondary-charts">
        <article className="dashboard-card chart-card">
          <div className="dashboard-card-heading">
            <div>
              <h2>Meilleurs produits</h2>
              <p>Classement par chiffre d’affaires</p>
            </div>
          </div>
          {topProducts.length === 0 ? (
            <ChartEmpty>Aucun produit vendu sur cette période.</ChartEmpty>
          ) : (
            <div className="chart-canvas chart-bars">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProducts}
                  layout="vertical"
                  margin={{ top: 4, right: 12, bottom: 4, left: 4 }}
                  accessibilityLayer
                >
                  <CartesianGrid stroke="var(--border)" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={compactXof}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={112}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    wrapperClassName="dashboard-chart-tooltip"
                    formatter={(value) => formatXof(String(value ?? 0))}
                    labelFormatter={(label) => String(label)}
                  />
                  <Bar
                    dataKey="value"
                    name="Ventes"
                    fill="var(--navy)"
                    radius={[0, 5, 5, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {canViewTeam ? (
          <article className="dashboard-card chart-card">
            <div className="dashboard-card-heading">
              <div>
                <h2>Performance des employés</h2>
                <p>Ventes enregistrées sur la période</p>
              </div>
            </div>
            {employees.length === 0 ? (
              <ChartEmpty>Aucune vente d’employé sur cette période.</ChartEmpty>
            ) : (
              <div className="chart-canvas chart-bars">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={employees}
                    layout="vertical"
                    margin={{ top: 4, right: 12, bottom: 4, left: 4 }}
                    accessibilityLayer
                  >
                    <CartesianGrid stroke="var(--border)" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={compactXof}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={112}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      wrapperClassName="dashboard-chart-tooltip"
                      formatter={(value) => formatXof(String(value ?? 0))}
                      labelFormatter={(label) => String(label)}
                    />
                    <Bar
                      dataKey="value"
                      name="Ventes"
                      fill="var(--gold)"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </article>
        ) : null}
      </div>
    </>
  );
}

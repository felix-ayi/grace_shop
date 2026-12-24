import { Suspense, type ReactNode } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  ClipboardList,
  LogOut,
  PackageX,
  ReceiptText,
  ShoppingBasket,
  Store,
  TrendingUp,
} from "lucide-react";
import Decimal from "decimal.js";
import DashboardCharts, { MiniSparkline } from "./dashboard-charts";
import DashboardPeriodFilter from "./dashboard-period-filter";
import DashboardAssistant from "./dashboard-assistant";
import { formatQuantity, formatXof } from "@/lib/format";
import { requirePagePermission } from "@/server/auth/dal";
import { SYSTEM_ROLES } from "@/server/auth/permission-catalog";
import AdminNavLinks from "./admin-nav-links";
import {
  resolveDashboardRange,
  toDateKey,
  type DashboardSearchParams,
} from "@/server/services/dashboard-period";
import {
  formatDashboardDate,
  getDashboardData,
} from "@/server/services/dashboard-service";
import { getRetailRevenueForecast } from "@/server/services/retail-intelligence-service";

type AppHomeProps = {
  searchParams: Promise<DashboardSearchParams>;
};

export default function AppHomePage({ searchParams }: AppHomeProps) {
  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-lockup" aria-label="LA GRÂCE SHOP, SMART BOUTIQUE">
          <div className="brand-mark" aria-hidden="true">
            LG
          </div>
          <div>
            <p className="brand-name">LA GRÂCE SHOP</p>
            <p className="brand-product">SMART BOUTIQUE</p>
          </div>
        </div>
        <div className="app-header-actions">
          <nav className="catalog-nav" aria-label="Navigation principale">
            <a href="/app" aria-current="page">Tableau de bord</a>
            <a href="/app/products">Produits</a>
            <a href="/app/stock">Stock</a>
          <a href="/app/sales">Caisse</a>
          <a href="/app/expenses">Dépenses</a>
          <a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a>
          <a href="/app/notifications">Notifications</a><Suspense fallback={null}><AdminNavLinks /></Suspense>
          <a href="/app/closing">Clôture journalière</a></nav>
          <form action="/api/auth/logout" method="post">
            <button className="app-logout" type="submit">
              <LogOut size={17} aria-hidden="true" />
              Déconnexion
            </button>
          </form>
        </div>
      </header>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function DashboardContent({ searchParams }: AppHomeProps) {
  const user = await requirePagePermission("dashboard:read");
  const params = await searchParams;
  const { range, invalidFilter } = resolveDashboardRange(params);
  const [data, forecast] = await Promise.all([
    getDashboardData(user, range),
    getRetailRevenueForecast(user),
  ]);
  const roleLabel =
    SYSTEM_ROLES.find(({ key }) => key === user.roleKey)?.label ?? "Compte";
  const selectedPeriod =
    invalidFilter &&
    (Array.isArray(params.period) ? params.period[0] : params.period) === "custom"
      ? "custom"
      : range.period;
  const customStart = singleDateParam(params.start);
  const customEnd = singleDateParam(params.end);
  const revenueTrend = data.trend.map(({ currentValue }) => currentValue);
  const salesTrend = data.trend.map(({ currentSalesCount }) => currentSalesCount);
  const quantityTrend = data.trend.map(({ currentQuantity }) => currentQuantity);
  const rangeLabel =
    range.period === "today"
      ? `Aujourd’hui · ${formatDashboardDate(range.start)}`
      : `${formatDashboardDate(range.start)} – ${formatDashboardDate(
          new Date(range.endExclusive.getTime() - 1),
        )}`;

  return (
    <>
      <section className="dashboard-heading" aria-labelledby="dashboard-title">
        <div>
          <p className="eyebrow">Tableau de bord · {roleLabel}</p>
          <h1 className="dashboard-title" id="dashboard-title">
            Bonjour, {user.fullName}.
          </h1>
          <p className="dashboard-date">
            <CalendarDays size={16} aria-hidden="true" />
            {formatDashboardDate(new Date())}
          </p>
        </div>

        <DashboardPeriodFilter
          selectedPeriod={selectedPeriod}
          customStart={customStart}
          customEnd={customEnd}
        />
      </section>

      {invalidFilter ? (
        <p className="dashboard-filter-error" role="alert">
          <CircleAlert size={18} aria-hidden="true" />
          Les dates saisies sont invalides. Choisissez une période valide.
        </p>
      ) : null}

      <div className="dashboard-period-caption">
        <span>{rangeLabel}</span>
        <span>Comparaison avec la période précédente</span>
      </div>

      {!data.hasActivity ? (
        <div className="dashboard-empty-banner" role="status">
          <div className="empty-banner-icon" aria-hidden="true">
            <CircleDashed size={21} />
          </div>
          <div>
            <h2>Aucune activité enregistrée pour cette période</h2>
            <p>
              Les indicateurs affichent uniquement les données réelles de la
              boutique.
            </p>
          </div>
        </div>
      ) : null}

      <section
        className="dashboard-kpis"
        aria-label="Indicateurs de la période sélectionnée"
      >
        <MetricCard
          icon={<Banknote size={19} aria-hidden="true" />}
          label={data.isEmployee ? "Mes encaissements nets" : "Chiffre d’affaires net"}
          value={formatXof(new Decimal(data.revenue.value))}
          delta={data.revenue.delta}
          values={revenueTrend}
        />
        <MetricCard
          icon={<ReceiptText size={19} aria-hidden="true" />}
          label={data.isEmployee ? "Mes ventes" : "Nombre de ventes"}
          value={data.salesCount.value}
          suffix="transactions"
          delta={data.salesCount.delta}
          values={salesTrend}
        />
        <MetricCard
          icon={<ShoppingBasket size={19} aria-hidden="true" />}
          label={data.isEmployee ? "Mes articles vendus" : "Articles vendus"}
          value={formatQuantity(data.quantity.value)}
          suffix="articles"
          delta={data.quantity.delta}
          values={quantityTrend}
        />
        {data.expenses ? (
          <MetricCard
            icon={<ClipboardList size={19} aria-hidden="true" />}
            label="Dépenses"
            value={formatXof(new Decimal(data.expenses.value))}
            delta={data.expenses.delta}
            values={[]}
            lowerIsBetter
          />
        ) : null}
        {data.result ? (
          <MetricCard
            icon={<TrendingUp size={19} aria-hidden="true" />}
            label="Résultat estimé"
            value={formatXof(new Decimal(data.result.value))}
            delta={data.result.delta}
            values={[]}
            note="Marge − remboursements + retours − dépenses"
          />
        ) : null}
        {data.canViewFinancials ? (
          <MetricCard
            icon={<Store size={19} aria-hidden="true" />}
            label="Valeur actuelle du stock"
            value={
              data.stockValue === null
                ? "—"
                : formatXof(new Decimal(data.stockValue))
            }
            values={[]}
            note={
              data.stockValue === null
                ? "Aucun produit actif enregistré"
                : "Au coût d’achat"
            }
          />
        ) : null}
      </section>

      <DashboardAssistant
        forecast={forecast}
        revenue={formatXof(new Decimal(data.revenue.value))}
        salesCount={data.salesCount.value}
        canViewStock={data.canViewStock}
        stockAlerts={data.stockAlerts}
        topProducts={data.topProducts}
      />

      <DashboardCharts
        trend={data.trend}
        categories={data.categories}
        payments={data.payments}
        topProducts={data.topProducts}
        employees={data.employees}
        canViewTeam={data.canViewTeam}
        rangeStart={toDateKey(range.start)}
        rangeDayCount={range.dayCount}
      />

      <section className="dashboard-detail-grid" aria-label="Détails récents">
        {data.canViewStockAlerts ? (
          <StockAlertsPanel alerts={data.stockAlerts} />
        ) : null}
        <RecentSalesPanel sales={data.recentSales} />
        {data.canViewAudit ? (
          <ActivityPanel entries={data.recentActivity} />
        ) : null}
      </section>
    </>
  );
}

function MetricCard({
  icon,
  label,
  value,
  suffix,
  delta,
  values,
  lowerIsBetter = false,
  note,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  suffix?: string;
  delta?: { value: string; direction: "up" | "down" | "flat" | "new" };
  values: number[];
  lowerIsBetter?: boolean;
  note?: string;
}) {
  const improving =
    delta?.direction === "flat" ||
    delta?.direction === "new" ||
    (delta?.direction === "up" && !lowerIsBetter) ||
    (delta?.direction === "down" && lowerIsBetter);
  const DeltaIcon =
    delta?.direction === "up"
      ? ArrowUpRight
      : delta?.direction === "down"
        ? ArrowDownRight
        : CircleCheck;

  return (
    <article className="dashboard-kpi-card">
      <div className="kpi-card-top">
        <span className="kpi-icon">{icon}</span>
        <MiniSparkline values={values} />
      </div>
      <p className="kpi-label">{label}</p>
      <strong className="kpi-value">{value}</strong>
      {suffix ? <span className="kpi-suffix">{suffix}</span> : null}
      {delta ? (
        <p
          className={`kpi-delta ${
            improving ? "kpi-delta-positive" : "kpi-delta-negative"
          }`}
        >
          <DeltaIcon size={15} aria-hidden="true" />
          <span>{delta.value}</span>
          <span className="visually-hidden">
            par rapport à la période précédente
          </span>
        </p>
      ) : null}
      {note ? <p className="kpi-note">{note}</p> : null}
    </article>
  );
}

function StockAlertsPanel({
  alerts,
}: {
  alerts: Awaited<ReturnType<typeof getDashboardData>>["stockAlerts"];
}) {
  return (
    <article className="dashboard-card detail-card">
      <div className="dashboard-card-heading">
        <div>
          <h2>Alertes de stock</h2>
          <p>Produits au seuil d’alerte ou en rupture</p>
        </div>
      </div>
      {alerts.length === 0 ? (
        <div className="panel-empty">
          <CircleCheck size={18} aria-hidden="true" />
          <p>Aucune alerte de stock pour le moment.</p>
        </div>
      ) : (
        <ul className="detail-list">
          {alerts.map((alert) => (
            <li className="stock-alert-row" key={alert.id}>
              <span
                className={
                  alert.isOutOfStock
                    ? "stock-alert-icon stock-alert-danger"
                    : "stock-alert-icon stock-alert-warning"
                }
                aria-hidden="true"
              >
                {alert.isOutOfStock ? (
                  <PackageX size={17} />
                ) : (
                  <CircleAlert size={17} />
                )}
              </span>
              <div className="detail-row-copy">
                <strong>{alert.name}</strong>
                <span>Réf. {alert.reference}</span>
              </div>
              <span
                className={
                  alert.isOutOfStock
                    ? "stock-status stock-status-danger"
                    : "stock-status stock-status-warning"
                }
              >
                {alert.isOutOfStock
                  ? "Rupture"
                  : `Stock faible · ${formatQuantity(alert.quantity)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function RecentSalesPanel({
  sales,
}: {
  sales: Awaited<ReturnType<typeof getDashboardData>>["recentSales"];
}) {
  return (
    <article className="dashboard-card detail-card">
      <div className="dashboard-card-heading">
        <div>
          <h2>Dernières transactions</h2>
          <p>Ventes enregistrées sur la période choisie</p>
        </div>
      </div>
      {sales.length === 0 ? (
        <div className="panel-empty">
          <ReceiptText size={18} aria-hidden="true" />
          <p>Aucune transaction sur cette période.</p>
        </div>
      ) : (
        <ul className="detail-list transaction-list">
          {sales.map((sale) => (
            <li className="transaction-row" key={sale.id}>
              <div className="detail-row-copy">
                <strong>{sale.receiptNumber}</strong>
                <span>
                  {sale.time} · {sale.cashier}
                </span>
              </div>
              <div className="transaction-meta">
                <span className="transaction-payment">
                  {sale.paymentMethods.length > 1
                    ? `Mixte · ${sale.paymentMethods.join(" · ")}`
                    : sale.paymentMethods[0] ?? "Paiement absent"}
                </span>
                <strong className="transaction-amount">{sale.amount}</strong>
                <span className="transaction-status">{sale.status}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function ActivityPanel({
  entries,
}: {
  entries: Awaited<ReturnType<typeof getDashboardData>>["recentActivity"];
}) {
  return (
    <article className="dashboard-card detail-card">
      <div className="dashboard-card-heading">
        <div>
          <h2>Activité récente</h2>
          <p>Événements consignés dans le journal d’audit</p>
        </div>
      </div>
      {entries.length === 0 ? (
        <div className="panel-empty">
          <Activity size={18} aria-hidden="true" />
          <p>Aucune activité enregistrée.</p>
        </div>
      ) : (
        <ul className="detail-list">
          {entries.map((entry) => (
            <li className="activity-row" key={entry.id}>
              <span className="activity-icon" aria-hidden="true">
                <Activity size={16} />
              </span>
              <div className="detail-row-copy">
                <strong>{entry.description}</strong>
                <span>{entry.time}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" role="status" aria-label="Chargement du tableau de bord">
      <span className="skeleton-line skeleton-heading" />
      <span className="skeleton-line skeleton-caption" />
      <div className="skeleton-kpi-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <span className="skeleton-card" key={index} />
        ))}
      </div>
      <span className="visually-hidden">Chargement des données réelles…</span>
    </div>
  );
}

function singleDateParam(value: string | string[] | undefined): string {
  const date = Array.isArray(value) ? (value.length === 1 ? value[0] : "") : value;

  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
}

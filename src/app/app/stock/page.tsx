import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { hasPermission } from "@/server/auth/permission-catalog";
import { listStockOverview } from "@/server/services/stock-service";
import StockClient from "./stock-client";

type StockPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function StockPage({ searchParams }: StockPageProps) {
  return (
    <main className="app-shell">
      <header className="app-header catalog-app-header">
        <a className="brand-lockup catalog-brand-link" href="/app">
          <span className="brand-mark" aria-hidden="true">LG</span>
          <span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span>
        </a>
        <nav className="catalog-nav" aria-label="Navigation principale">
          <a href="/app">Tableau de bord</a>
          <a href="/app/products">Produits</a>
          <a href="/app/stock" aria-current="page">Stock</a><a href="/app/stock/inventory">Inventaire</a>
          <a href="/app/sales">Caisse</a>
          <a href="/app/expenses">Dépenses</a>
          <a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a>
        <a href="/app/notifications">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
        <form action="/api/auth/logout" method="post">
          <button className="app-logout" type="submit"><LogOut size={17} aria-hidden="true" />Déconnexion</button>
        </form>
      </header>
      <Suspense fallback={<StockSkeleton />}>
        <StockContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function StockContent({ searchParams }: StockPageProps) {
  await searchParams;
  const user = await requirePagePermission("stock:read");
  const data = await listStockOverview(hasPermission(user.permissions, "products:cost:read"));
  return <StockClient initial={data} canManage={hasPermission(user.permissions, "stock:manage")} />;
}

function StockSkeleton() {
  return (
    <div className="stock-page" role="status" aria-label="Chargement du stock">
      <span className="skeleton-line skeleton-heading" />
      <div className="catalog-skeleton-toolbar" />
      <div className="stock-table-panel"><span className="skeleton-line skeleton-heading" /></div>
    </div>
  );
}

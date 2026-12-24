import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { hasPermission } from "@/server/auth/permission-catalog";
import { listPosProducts, listRecentSales } from "@/server/services/sales-service";
import { getCashOverview } from "@/server/services/cash-service";
import { listCustomers } from "@/server/services/customer-service";
import SalesClient from "./sales-client";

export default function SalesPage() {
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
          <a href="/app/stock">Stock</a>
          <a href="/app/sales" aria-current="page">Caisse</a><a href="/app/customers">Clients & fidélité</a>
          <a href="/app/expenses">Dépenses</a>
          <a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a>
        <a href="/app/notifications">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
        <form action="/api/auth/logout" method="post">
          <button className="app-logout" type="submit"><LogOut size={17} aria-hidden="true" />Déconnexion</button>
        </form>
      </header>
      <Suspense fallback={<div className="sales-page"><div className="stock-table-panel">Chargement de la caisse…</div></div>}>
        <SalesContent />
      </Suspense>
    </main>
  );
}

async function SalesContent() {
  const actor = await requirePagePermission("sales:create");
  const [products, sales, cash, customers] = await Promise.all([
    listPosProducts(),
    listRecentSales(30, hasPermission(actor.permissions, "sales:read:all") ? undefined : actor.id),
    getCashOverview(actor),
    listCustomers(200),
  ]);
  return <SalesClient products={products} sales={sales} cashOpen={Boolean(cash.session)} canDiscount={hasPermission(actor.permissions, "discount:apply")} customers={customers} canManageCustomers={hasPermission(actor.permissions, "customers:manage")} />;
}

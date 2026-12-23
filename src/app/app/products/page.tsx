import { Suspense } from "react";
import { Archive, LogOut } from "lucide-react";
import CatalogClient from "../catalog-client";
import { requirePagePermission } from "@/server/auth/dal";
import { hasPermission } from "@/server/auth/permission-catalog";
import {
  listCatalog,
  type CatalogSearchParams,
} from "@/server/services/catalog-service";

type ProductsPageProps = {
  searchParams: Promise<CatalogSearchParams>;
};

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <main className="app-shell">
      <header className="app-header catalog-app-header">
        <a className="brand-lockup catalog-brand-link" href="/app">
          <span className="brand-mark" aria-hidden="true">LG</span>
          <span>
            <span className="brand-name">LA GRÂCE SHOP</span>
            <span className="brand-product">SMART BOUTIQUE</span>
          </span>
        </a>
        <nav className="catalog-nav" aria-label="Navigation principale">
          <a href="/app">Tableau de bord</a>
          <a href="/app/products" aria-current="page">Produits</a>
          <a href="/app/stock">Stock</a>
          <a href="/app/sales">Caisse</a>
          <a href="/app/expenses">Dépenses</a>
          <a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a>
        <a href="/app/notifications">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
        <form action="/api/auth/logout" method="post">
          <button className="app-logout" type="submit">
            <LogOut size={17} aria-hidden="true" />
            Déconnexion
          </button>
        </form>
      </header>
      <Suspense fallback={<CatalogSkeleton />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ProductsContent({ searchParams }: ProductsPageProps) {
  const user = await requirePagePermission("products:read");
  const params = await searchParams;
  const data = await listCatalog(params);
  const canManage = hasPermission(user.permissions, "products:manage");
  const canViewCost = hasPermission(user.permissions, "products:cost:read");

  return (
    <CatalogClient
      {...data}
      canManage={canManage}
      canViewCost={canViewCost}
    />
  );
}

function CatalogSkeleton() {
  return (
    <div className="catalog-skeleton" role="status" aria-label="Chargement du catalogue">
      <span className="skeleton-line skeleton-heading" />
      <div className="catalog-skeleton-toolbar" />
      <div className="catalog-skeleton-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <span className="catalog-skeleton-card" key={index}>
            <Archive size={18} aria-hidden="true" />
          </span>
        ))}
      </div>
      <span className="visually-hidden">Chargement des produits…</span>
    </div>
  );
}

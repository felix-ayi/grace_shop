import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { hasPermission } from "@/server/auth/permission-catalog";
import { listExpenses } from "@/server/services/expense-service";
import ExpensesClient from "./expenses-client";

export default function ExpensesPage() {
  return <main className="app-shell">
    <header className="app-header catalog-app-header">
      <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
      <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/sales">Caisse</a><a href="/app/expenses" aria-current="page">Dépenses</a><a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a><a href="/app/notifications">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
      <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
    </header>
    <Suspense fallback={<div className="expenses-page"><div className="stock-table-panel">Chargement des dépenses…</div></div>}><ExpensesContent/></Suspense>
  </main>;
}
async function ExpensesContent() {
  const actor = await requirePagePermission("expenses:read");
  const data = await listExpenses();
  return <ExpensesClient initial={data} canCreate={hasPermission(actor.permissions, "expenses:create")} />;
}

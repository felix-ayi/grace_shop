import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { listInventoryHistory,listInventoryProducts } from "@/server/services/inventory-service";
import InventoryClient from "./inventory-client";

export default function InventoryPage(){
 return <main className="app-shell">
  <header className="app-header catalog-app-header">
   <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
   <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/stock/inventory" aria-current="page">Inventaire</a><a href="/app/sales">Caisse</a><a href="/app/expenses">Dépenses</a><a href="/app/cash">Session caisse</a><a href="/app/closing">Clôture</a></nav>
   <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
  </header>
  <Suspense fallback={<div className="inventory-page"><div className="stock-table-panel">Chargement de l’inventaire…</div></div>}><InventoryContent/></Suspense>
 </main>;
}
async function InventoryContent(){
 await requirePagePermission("stock:manage");
 const [products,history]=await Promise.all([listInventoryProducts(),listInventoryHistory()]);
 return <InventoryClient products={products} history={history}/>;
}

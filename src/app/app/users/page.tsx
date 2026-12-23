import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { listManagedUsers } from "@/server/services/user-service";
import UsersClient from "./users-client";

export default function UsersPage(){
 return <main className="app-shell">
  <header className="app-header catalog-app-header">
   <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
   <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/sales">Caisse</a><a href="/app/expenses">Dépenses</a><a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a><a href="/app/users" aria-current="page">Équipe</a></nav>
   <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
  </header>
  <Suspense fallback={<div className="users-page"><div className="stock-table-panel">Chargement des comptes…</div></div>}><UsersContent/></Suspense>
 </main>;
}
async function UsersContent(){await requirePagePermission("users:manage");const data=await listManagedUsers();return <UsersClient initial={data}/>;}

import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { listNotifications } from "@/server/services/notification-service";
import NotificationsClient from "./notifications-client";

export default function NotificationsPage(){
 return <main className="app-shell">
  <header className="app-header catalog-app-header">
   <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
   <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/sales">Caisse</a><a href="/app/expenses">Dépenses</a><a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a><a href="/app/notifications" aria-current="page">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
   <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
  </header>
  <Suspense fallback={<div className="notifications-page"><div className="stock-table-panel">Chargement des notifications…</div></div>}><NotificationsContent/></Suspense>
 </main>;
}
async function NotificationsContent(){const actor=await requirePagePermission("notifications:read");return <NotificationsClient initial={await listNotifications(actor)}/>;}

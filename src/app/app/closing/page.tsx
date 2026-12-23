import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { requirePagePermission } from "@/server/auth/dal";
import { getDailyClosingOverview } from "@/server/services/daily-closing-service";
import DailyClosingClient from "./daily-closing-client";

type Props={searchParams:Promise<{date?:string}>};
export default function DailyClosingPage({searchParams}:Props){
 return <main className="app-shell">
  <header className="app-header catalog-app-header">
   <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
   <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/sales">Caisse</a><a href="/app/expenses">Dépenses</a><a href="/app/cash">Session caisse</a><a href="/app/closing" aria-current="page">Clôture journalière</a><a href="/app/refunds">Retours</a><a href="/app/reports">Rapports</a><a href="/app/notifications">Notifications</a></nav>
   <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
  </header>
  <Suspense fallback={<div className="daily-closing-page"><div className="stock-table-panel">Calcul des montants journaliers…</div></div>}><ClosingContent searchParams={searchParams}/></Suspense>
 </main>;
}
async function ClosingContent({searchParams}:Props){
 await requirePagePermission("cash:close");const params=await searchParams;
 const date=params.date&&/^\d{4}-\d{2}-\d{2}$/.test(params.date)?params.date:new Date().toISOString().slice(0,10);
 return <DailyClosingClient date={date} initial={await getDailyClosingOverview(date)}/>;
}

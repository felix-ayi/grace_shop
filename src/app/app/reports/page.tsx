import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getCurrentUser } from "@/server/auth/session";
import { hasPermission } from "@/server/auth/permission-catalog";
import { getReportData } from "@/server/services/report-service";
import ReportsClient from "./reports-client";

type Props={searchParams:Promise<{start?:string;end?:string}>};
export default function ReportsPage({searchParams}:Props){
 return <main className="app-shell">
  <header className="app-header catalog-app-header">
   <a className="brand-lockup catalog-brand-link" href="/app"><span className="brand-mark" aria-hidden="true">LG</span><span><span className="brand-name">LA GRÂCE SHOP</span><span className="brand-product">SMART BOUTIQUE</span></span></a>
   <nav className="catalog-nav" aria-label="Navigation principale"><a href="/app">Tableau de bord</a><a href="/app/products">Produits</a><a href="/app/stock">Stock</a><a href="/app/sales">Caisse</a><a href="/app/expenses">Dépenses</a><a href="/app/cash">Clôture</a><a href="/app/refunds">Retours</a><a href="/app/reports" aria-current="page">Rapports</a><a href="/app/notifications">Notifications</a><a href="/app/closing">Clôture journalière</a></nav>
   <form action="/api/auth/logout" method="post"><button className="app-logout" type="submit"><LogOut size={17}/>Déconnexion</button></form>
  </header>
  <Suspense fallback={<div className="reports-page"><div className="stock-table-panel">Préparation du rapport…</div></div>}><ReportsContent searchParams={searchParams}/></Suspense>
 </main>;
}
async function ReportsContent({searchParams}:Props){
 const actor=await getCurrentUser();if(!actor)redirect("/login");
 if(!actor.permissions.some(p=>["reports:read:own","reports:read:partial","reports:read:full"].includes(p)))notFound();
 const params=await searchParams;const data=await getReportData(actor,params.start,params.end);
 return <ReportsClient initial={data}/>;
}

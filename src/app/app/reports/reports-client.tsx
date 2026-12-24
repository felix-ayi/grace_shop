"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { formatQuantity, formatXof } from "@/lib/format";

type Data={
 period:{start:string;end:string};canViewExpenses:boolean;canViewProfit:boolean;salesCount:number;grossSales:string;refunds:string;revenue:string;quantitySold:string;expenses:string|null;expenseCount:number|null;estimatedResult:string|null;
 payments:{method:string;amount:string}[];topProducts:{id:string;name:string;quantity:string;revenue:string}[];
};
const paymentLabels:Record<string,string>={CASH:"Espèces",TMONEY:"Ancien paiement mobile",FLOOZ:"Ancien paiement mobile"};
export default function ReportsClient({initial}:{initial:Data}){
 const [start,setStart]=useState(initial.period.start);const [end,setEnd]=useState(initial.period.end);
 const router=useRouter();
 function apply(){router.push(`/app/reports?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`);}
 const exportUrl=`/api/reports/export?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`;
 return <div className="reports-page">
  <section className="catalog-heading"><div><p className="eyebrow">Analyse de l’activité</p><h1>Rapports</h1><p className="catalog-count">Synthèse des ventes et indicateurs de la boutique.</p></div><div className="report-actions"><a className="catalog-secondary-button" href={exportUrl}><Download size={16}/>Exporter CSV</a><button className="catalog-primary-button" type="button" onClick={()=>window.print()}><Printer size={16}/>Imprimer / PDF</button></div></section>
  <section className="stock-operation-panel report-filter"><label>Du<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Au<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label><button className="catalog-primary-button" type="button" onClick={apply}>Actualiser</button></section>
  <div className="report-period">Période du {new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeZone:"Africa/Lome"}).format(new Date(initial.period.start+"T00:00:00Z"))} au {new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeZone:"Africa/Lome"}).format(new Date(initial.period.end+"T00:00:00Z"))}</div>
  <section className="report-kpis"><article><span>Chiffre d’affaires net</span><strong>{formatXof(initial.revenue)}</strong></article><article><span>Ventes enregistrées</span><strong>{initial.salesCount}</strong></article><article><span>Articles vendus</span><strong>{formatQuantity(initial.quantitySold)}</strong></article><article><span>Remboursements</span><strong>{formatXof(initial.refunds)}</strong></article>
   {initial.canViewExpenses?<article><span>Dépenses</span><strong>{formatXof(initial.expenses??"0")}</strong></article>:null}
   {initial.canViewProfit?<article><span>Résultat estimé</span><strong>{formatXof(initial.estimatedResult??"0")}</strong></article>:null}
  </section>
  <div className="report-columns">
   <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Encaissements</p><h2>Répartition des paiements</h2></div></div><div className="report-payment-list">{initial.payments.map(p=><div key={p.method}><span>{paymentLabels[p.method]??p.method}</span><strong>{formatXof(p.amount)}</strong></div>)}{initial.payments.length===0?<p className="sales-empty">Aucun encaissement sur cette période.</p>:null}</div></section>
   <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Performance</p><h2>Meilleurs produits</h2></div></div><div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Produit</th><th>Quantité</th><th>Ventes</th></tr></thead><tbody>{initial.topProducts.map(p=><tr key={p.id}><td><strong>{p.name}</strong></td><td>{formatQuantity(p.quantity)}</td><td>{formatXof(p.revenue)}</td></tr>)}{initial.topProducts.length===0?<tr><td colSpan={3}>Aucun produit vendu.</td></tr>:null}</tbody></table></div></section>
  </div>
  <p className="report-disclaimer">Le résultat estimé affiché correspond au chiffre d’affaires net diminué des dépenses enregistrées. Il ne remplace pas une comptabilité complète.</p>
 </div>;
}

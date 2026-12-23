"use client";
import { useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatQuantity,formatXof } from "@/lib/format";
type Closing={id:string;status:"CLOSED"|"CORRECTED";businessDate:Date|string;salesTotal:string;transactionCount:number;quantitySold:string;cashTotal:string;tmoneyTotal:string;floozTotal:string;expenseTotal:string;expectedCash:string;countedCash:string;variance:string;closedBy:string;closedAt:Date|string;correctionReason:string|null;correctedBy:string|null}|null;
type Data={salesTotal:string;transactionCount:number;quantitySold:string;cashTotal:string;tmoneyTotal:string;floozTotal:string;expenseTotal:string;refundTotal:string;expectedCash:string;closing:Closing};
export default function DailyClosingClient({date,initial}:{date:string;initial:Data}){
 const router=useRouter();
 const [countedCash,setCountedCash]=useState(initial.closing?.countedCash??initial.expectedCash);
 const [reason,setReason]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>,action:"CLOSE"|"CORRECT"){
  event.preventDefault();setBusy(true);setError("");setSuccess("");
  try{const response=await fetch("/api/closing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,businessDate:date,countedCash,reason})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Clôture impossible.");setSuccess(action==="CLOSE"?"Journée clôturée.":"Correction enregistrée.");window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}
 }
 const closing=initial.closing;
 return <div className="daily-closing-page">
  <section className="catalog-heading"><div><p className="eyebrow">Contrôle de fin de journée</p><h1>Clôture journalière</h1><p className="catalog-count">Consolidation de toutes les ventes, dépenses et opérations de la journée.</p></div></section>
  <section className="stock-operation-panel daily-date-filter"><label>Journée à contrôler<input type="date" value={date} onChange={e=>router.push("/app/closing?date="+e.target.value)}/></label><span>{closing?closing.status==="CORRECTED"?"Clôture corrigée":"Journée clôturée":"Journée non clôturée"}</span></section>
  <section className="report-kpis"><article><span>Ventes brutes</span><strong>{formatXof(initial.salesTotal)}</strong></article><article><span>Transactions</span><strong>{initial.transactionCount}</strong></article><article><span>Articles vendus</span><strong>{formatQuantity(initial.quantitySold)}</strong></article><article><span>Dépenses</span><strong>{formatXof(initial.expenseTotal)}</strong></article><article><span>Remboursements</span><strong>{formatXof(initial.refundTotal)}</strong></article></section>
  <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Répartition des encaissements</p><h2>Modes de paiement</h2></div></div>
   <div className="daily-payment-grid"><div><span>Espèces encaissées</span><strong>{formatXof(initial.cashTotal)}</strong></div><div><span>TMoney</span><strong>{formatXof(initial.tmoneyTotal)}</strong></div><div><span>Flooz</span><strong>{formatXof(initial.floozTotal)}</strong></div><div><span>Espèces théoriques après dépenses et remboursements</span><strong>{formatXof(initial.expectedCash)}</strong></div></div>
  </section>
  {closing?<section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Clôture enregistrée</p><h2>{closing.status==="CORRECTED"?"Clôture corrigée":"Clôture initiale"}</h2></div><span>{closing.status==="CORRECTED"?"Correction":"Verrouillée"}</span></div>
    <div className="daily-closing-summary"><div><span>Espèces attendues</span><strong>{formatXof(closing.expectedCash)}</strong></div><div><span>Espèces comptées</span><strong>{formatXof(closing.countedCash)}</strong></div><div><span>Écart</span><strong className={Number(closing.variance)===0?"cash-balanced":"cash-variance"}>{formatXof(closing.variance)}</strong></div></div>
    <p className="cash-readonly">Clôturée par {closing.closedBy} · {new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(closing.closedAt))}</p>
    {closing.correctionReason?<p className="cash-readonly">Motif de correction : {closing.correctionReason} · {closing.correctedBy}</p>:null}
    {closing.status==="CLOSED"?<form className="daily-closing-form" onSubmit={e=>void submit(e,"CORRECT")}><h3>Correction autorisée</h3><label>Montant réellement compté (FCFA)<input required inputMode="numeric" pattern="[0-9]+" value={countedCash} onChange={e=>setCountedCash(e.target.value)}/></label><label>Motif obligatoire<input required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Expliquez la correction"/></label><button className="catalog-secondary-button" disabled={busy}>{busy?"Correction…":"Enregistrer une correction"}</button></form>:<p className="cash-readonly">Cette journée a déjà fait l’objet d’une correction. La clôture est définitivement verrouillée.</p>}
  </section>:<section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Validation</p><h2>Clôturer la journée</h2></div></div>
    <form className="daily-closing-form" onSubmit={e=>void submit(e,"CLOSE")}><label>Espèces réellement comptées (FCFA)<input required inputMode="numeric" pattern="[0-9]+" value={countedCash} onChange={e=>setCountedCash(e.target.value)}/></label><p className="cash-readonly">L’écart sera calculé automatiquement et la clôture sera verrouillée.</p><button className="catalog-primary-button" disabled={busy}>{busy?"Clôture…":"Confirmer la clôture"}</button></form>
  </section>}
  {error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
 </div>;
}

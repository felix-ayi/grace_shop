"use client";
import { useMemo, useState } from "react";
type Event={id:string;action:string;entityType:string;entityId:string|null;occurredAt:Date|string;actor:string;actorUsername:string|null;beforeState:unknown;afterState:unknown};
const labels:Record<string,string>={ACCOUNT_BOOTSTRAP:"Création du compte administrateur",USER_CREATED:"Création utilisateur",USER_UPDATED:"Modification utilisateur",USER_PASSWORD_RESET:"Réinitialisation mot de passe",USER_SESSIONS_REVOKED:"Révocation sessions",STOCK_RECEIPT:"Entrée de stock",STOCK_ADJUSTMENT:"Ajustement de stock",SALE_COMPLETED:"Vente enregistrée",REFUND_REQUESTED:"Demande remboursement",REFUND_COMPLETED:"Remboursement validé",REFUND_REJECTED:"Remboursement refusé",EXPENSE_CREATED:"Dépense enregistrée",CASH_SESSION_OPENED:"Ouverture caisse",CASH_SESSION_CLOSED:"Clôture caisse",SHOP_SETTINGS_UPDATED:"Modification paramètres"};
export default function AuditClient({initial}:{initial:Event[]}){
 const [filter,setFilter]=useState("ALL");
 const filtered=useMemo(()=>initial.filter(e=>filter==="ALL"||e.entityType===filter),[initial,filter]);
 const types=[...new Set(initial.map(e=>e.entityType))].sort();
 return <div className="audit-page">
  <section className="catalog-heading"><div><p className="eyebrow">Sécurité et traçabilité</p><h1>Journal d’audit</h1><p className="catalog-count">{initial.length} événements récents</p></div></section>
  <section className="stock-table-panel"><div className="audit-toolbar"><strong>Historique des actions</strong><label>Type d’événement<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="ALL">Tous les événements</option>{types.map(t=><option key={t} value={t}>{t}</option>)}</select></label></div>
   <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Date</th><th>Action</th><th>Utilisateur</th><th>Entité</th><th>Identifiant</th><th>Détails</th></tr></thead><tbody>
    {filtered.map(e=><tr key={e.id}><td>{new Intl.DateTimeFormat("fr-TG",{dateStyle:"short",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(e.occurredAt))}</td><td><strong>{labels[e.action]??e.action}</strong><small>{e.action}</small></td><td>{e.actor}<small>{e.actorUsername??""}</small></td><td>{e.entityType}</td><td>{e.entityId??"—"}</td><td><details><summary>Voir</summary><pre>{JSON.stringify({avant:e.beforeState,après:e.afterState},null,2)}</pre></details></td></tr>)}
    {filtered.length===0?<tr><td colSpan={6}>Aucun événement.</td></tr>:null}
   </tbody></table></div>
  </section>
 </div>;
}

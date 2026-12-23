"use client";
import { useState, type FormEvent } from "react";
import { formatXof } from "@/lib/format";

type Session = null | { id:string; openedAt:Date|string; openingFloat:string; cashSales:string; expectedCash:string; salesCount:number };
export default function CashClient({initial,canClose}:{initial:Session;canClose:boolean}) {
  const [session,setSession]=useState(initial);
  const [openingFloat,setOpeningFloat]=useState("0");
  const [countedCash,setCountedCash]=useState(initial?.expectedCash ?? "0");
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [result,setResult]=useState<{expectedCash:string;countedCash:string;variance:string}|null>(null);
  async function send(body:Record<string,string>){
    setBusy(true);setError("");setResult(null);
    try{
      const response=await fetch("/api/cash",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Opération impossible.");
      if(body.action==="OPEN")window.location.reload();else{setResult(data);setSession(null);}
    }catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}
  }
  function open(event:FormEvent<HTMLFormElement>){event.preventDefault();void send({action:"OPEN",openingFloat});}
  function close(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!session)return;void send({action:"CLOSE",sessionId:session.id,countedCash,reason});}
  return <div className="cash-page">
    <section className="catalog-heading"><div><p className="eyebrow">Gestion du tiroir-caisse</p><h1>Ouverture et clôture</h1><p className="catalog-count">Suivez le fond initial, les espèces encaissées et l’écart de caisse.</p></div></section>
    {session?<section className="stock-operation-panel">
      <div className="cash-status"><span className="cash-live-dot"/> Session ouverte depuis {new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(session.openedAt))}</div>
      <div className="stock-kpis cash-kpis"><article><span>Fond de caisse</span><strong>{formatXof(session.openingFloat)}</strong></article><article><span>Ventes en espèces</span><strong>{formatXof(session.cashSales)}</strong></article><article><span>Espèces issues des ventes</span><strong>{formatXof(session.expectedCash)}</strong></article></div>
      <p className="cash-sales-count">{session.salesCount} vente(s) rattachée(s) à cette session. Les dépenses et remboursements sont consolidés dans la clôture journalière.</p>
      {canClose?<form className="cash-form" onSubmit={close}>
        <label>Espèces réellement comptées (FCFA)<input required inputMode="numeric" pattern="[0-9]+" value={countedCash} onChange={e=>setCountedCash(e.target.value)}/></label>
        <label>Observation / motif (facultatif)<input maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Expliquez un éventuel écart"/></label>
        <button className="catalog-primary-button" disabled={busy}>{busy?"Clôture…":"Clôturer la session"}</button>
      </form>:<p className="cash-readonly">Vous pouvez consulter la caisse. La clôture est réservée à un responsable ou à l’administratrice.</p>}
    </section>:<section className="stock-operation-panel">
      <div className="stock-panel-heading"><div><p className="eyebrow">Nouvelle session</p><h2>Aucune caisse ouverte</h2></div></div>
      <form className="cash-form" onSubmit={open}><label>Fond de caisse initial (FCFA)<input required inputMode="numeric" pattern="[0-9]+" value={openingFloat} onChange={e=>setOpeningFloat(e.target.value)}/></label><button className="catalog-primary-button" disabled={busy}>{busy?"Ouverture…":"Ouvrir la caisse"}</button></form>
    </section>}
    {error?<p className="sales-error" role="alert">{error}</p>:null}
    {result?<section className="stock-operation-panel"><p className="eyebrow">Clôture effectuée</p><h2>Résultat de caisse</h2><div className="cash-result-grid"><div><span>Espèces attendues</span><strong>{formatXof(result.expectedCash)}</strong></div><div><span>Espèces comptées</span><strong>{formatXof(result.countedCash)}</strong></div><div><span>Écart</span><strong className={Number(result.variance)===0?"cash-balanced":"cash-variance"}>{formatXof(result.variance)}</strong></div></div><p className="cash-readonly">La clôture est enregistrée et son détail figure dans le journal d’audit.</p></section>:null}
  </div>;
}

"use client";
import { useMemo, useState, type FormEvent } from "react";
import { formatQuantity, formatXof } from "@/lib/format";

type Sale={id:string;receiptNumber:string;createdAt:Date|string;total:string;refundedAmount:string;items:{id:string;name:string;reference:string;quantity:string;total:string}[]};
type Refund={id:string;saleId:string;receiptNumber:string;cashier:string;requestedBy:string;status:string;amount:string;reason:string;refundMethod:string|null;createdAt:Date|string;items:{name:string;reference:string;quantity:string;amount:string}[]};
type Data={sales:Sale[];refunds:Refund[]};
export default function RefundsClient({initial,canRequest,canProcess}:{initial:Data;canRequest:boolean;canProcess:boolean}) {
  const [saleId,setSaleId]=useState(initial.sales[0]?.id??"");
  const selected=useMemo(()=>initial.sales.find(s=>s.id===saleId),[initial.sales,saleId]);
  const [saleItemId,setSaleItemId]=useState(selected?.items[0]?.id??"");
  const [quantity,setQuantity]=useState("1");
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [refundMethods,setRefundMethods]=useState<Record<string,"CASH"|"TMONEY"|"FLOOZ">>({});
  async function send(body:Record<string,unknown>){
    setBusy(typeof body.action === "string" ? body.action : "");setError("");setSuccess("");
    try{const response=await fetch("/api/refunds",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Opération impossible.");
      setSuccess(body.action==="REQUEST"?"Demande envoyée au responsable.":"Décision enregistrée.");window.location.reload();
    }catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy("");}
  }
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();void send({action:"REQUEST",saleId,reason,items:[{saleItemId,quantity}]});}
  async function process(refundId:string,decision:"APPROVE"|"REJECT"){await send({action:"PROCESS",refundId,decision,...(decision==="APPROVE"?{paymentMethod:refundMethods[refundId]??"CASH"}:{})});}
  return <div className="refunds-page">
    <section className="catalog-heading"><div><p className="eyebrow">Service après-vente</p><h1>Retours et remboursements</h1><p className="catalog-count">Demandes tracées, validation par un responsable et remise en stock automatique.</p></div></section>
    {canRequest?<section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Nouvelle demande</p><h2>Demander un remboursement</h2></div></div>
      <form className="refund-form" onSubmit={submit}>
        <label>Vente<select required value={saleId} onChange={e=>{setSaleId(e.target.value);setSaleItemId(initial.sales.find(s=>s.id===e.target.value)?.items[0]?.id??"");}}>{initial.sales.map(s=><option key={s.id} value={s.id}>Reçu #{s.receiptNumber} · {formatXof(s.total)} · {new Intl.DateTimeFormat("fr-TG",{dateStyle:"short",timeZone:"Africa/Lome"}).format(new Date(s.createdAt))}</option>)}</select></label>
        <label>Article<select required value={saleItemId} onChange={e=>setSaleItemId(e.target.value)}>{selected?.items.map(i=><option key={i.id} value={i.id}>{i.name} · {formatQuantity(i.quantity)} vendu(s)</option>)}</select></label>
        <label>Quantité à retourner<input required inputMode="decimal" value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="Ex. 1"/></label>
        <label>Motif obligatoire<input required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Décrivez le motif du retour"/></label>
        <button className="catalog-primary-button" disabled={!!busy||!saleId||!saleItemId}>{busy==="REQUEST"?"Envoi…":"Envoyer la demande"}</button>
      </form>
    </section>:null}
    {error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
    <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Suivi</p><h2>Demandes de remboursement</h2></div><span>{initial.refunds.length} demandes</span></div>
      <div className="refund-cards">{initial.refunds.map(r=><article className="refund-card" key={r.id}>
        <div className="refund-card-head"><div><strong>Reçu #{r.receiptNumber}</strong><small>{new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(r.createdAt))} · {r.requestedBy}</small></div><span className={`refund-status refund-status-${r.status.toLowerCase()}`}>{r.status==="PENDING"?"En attente":r.status==="COMPLETED"?"Validé":"Refusé"}</span></div>
        <p>{r.reason}</p><ul>{r.items.map((i,n)=><li key={n}>{i.name} · {formatQuantity(i.quantity)} · {formatXof(i.amount)}</li>)}</ul>
        <div className="refund-card-foot"><div><strong>{formatXof(r.amount)}</strong>{r.refundMethod?<small>Moyen : {r.refundMethod==="CASH"?"Espèces":r.refundMethod==="TMONEY"?"TMoney":"Flooz"}</small>:null}</div>{canProcess&&r.status==="PENDING"?<div className="refund-actions"><label className="refund-method-label">Moyen de remboursement<select value={refundMethods[r.id]??"CASH"} onChange={e=>setRefundMethods(current=>({...current,[r.id]:e.target.value as "CASH"|"TMONEY"|"FLOOZ"}))}><option value="CASH">Espèces</option><option value="TMONEY">TMoney</option><option value="FLOOZ">Flooz</option></select></label><button type="button" className="catalog-secondary-button" disabled={!!busy} onClick={()=>void process(r.id,"REJECT")}>Refuser</button><button type="button" className="catalog-primary-button" disabled={!!busy} onClick={()=>void process(r.id,"APPROVE")}>Valider et remettre en stock</button></div>:null}</div>
      </article>)}{initial.refunds.length===0?<p className="sales-empty">Aucune demande de remboursement.</p>:null}</div>
    </section>
  </div>;
}

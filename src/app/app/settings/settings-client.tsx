"use client";
import { useState,type FormEvent } from "react";
type Settings={name:string;phone:string;address:string;receiptFooter:string;currency:string;timeZone:string;allowEmployeeDiscounts:boolean;employeeDiscountLimitPercent:string;managerDiscountLimitPercent:string};
export default function SettingsClient({initial}:{initial:Settings}){
 const [form,setForm]=useState(initial);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 function update<K extends keyof Settings>(key:K,value:Settings[K]){setForm(current=>({...current,[key]:value}));}
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setSuccess("");
  try{const response=await fetch("/api/settings",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Enregistrement impossible.");setSuccess("Paramètres enregistrés.");}
  catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}
 }
 return <div className="settings-page">
  <section className="catalog-heading"><div><p className="eyebrow">Configuration de la boutique</p><h1>Paramètres</h1><p className="catalog-count">Informations affichées sur les reçus et règles de remise.</p></div></section>
  <form className="stock-operation-panel settings-form" onSubmit={submit}>
   <div className="stock-panel-heading"><div><p className="eyebrow">Identité commerciale</p><h2>Informations générales</h2></div></div>
   <label>Nom de la boutique<input required maxLength={160} value={form.name} onChange={e=>update("name",e.target.value)}/></label>
   <label>Téléphone<input required maxLength={32} value={form.phone} onChange={e=>update("phone",e.target.value)}/></label>
   <label>Adresse<input maxLength={240} value={form.address} onChange={e=>update("address",e.target.value)}/></label>
   <label>Message de bas de reçu<input maxLength={500} value={form.receiptFooter} onChange={e=>update("receiptFooter",e.target.value)}/></label>
   <div className="settings-readonly"><span>Devise</span><strong>{form.currency} · Franc CFA</strong><span>Fuseau horaire</span><strong>{form.timeZone}</strong></div>
   <div className="stock-panel-heading"><div><p className="eyebrow">Politique commerciale</p><h2>Limites de remise</h2></div></div>
   <label className="settings-toggle"><input type="checkbox" checked={form.allowEmployeeDiscounts} onChange={e=>update("allowEmployeeDiscounts",e.target.checked)}/>Autoriser les employés à appliquer des remises</label>
   <label>Plafond de remise employé (%)<input required inputMode="decimal" value={form.employeeDiscountLimitPercent} onChange={e=>update("employeeDiscountLimitPercent",e.target.value)}/></label>
   <label>Plafond de remise responsable (%)<input required inputMode="decimal" value={form.managerDiscountLimitPercent} onChange={e=>update("managerDiscountLimitPercent",e.target.value)}/></label>
   {error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
   <button className="catalog-primary-button" disabled={busy}>{busy?"Enregistrement…":"Enregistrer les paramètres"}</button>
  </form>
 </div>;
}

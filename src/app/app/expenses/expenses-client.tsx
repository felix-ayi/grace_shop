"use client";
import { useState, type FormEvent } from "react";
import { formatXof } from "@/lib/format";

type Data = {
  categories: { id: string; name: string }[];
  expenses: { id: string; label: string; amount: string; expenseDate: Date | string; description: string | null; category: string; paymentMethod: string; createdBy: string }[];
};
export default function ExpensesClient({ initial, canCreate }: { initial: Data; canCreate: boolean }) {
  const [label,setLabel]=useState("");
  const [categoryId,setCategoryId]=useState(initial.categories[0]?.id ?? "");
  const [amount,setAmount]=useState("");
  const [paymentMethod,setPaymentMethod]=useState<"CASH"|"TMONEY"|"FLOOZ">("CASH");
  const [expenseDate,setExpenseDate]=useState(new Date().toISOString().slice(0,10));
  const [description,setDescription]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setSuccess("");
    try{
      const response=await fetch("/api/expenses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({label,categoryId,amount,expenseDate,description,paymentMethod})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Enregistrement impossible.");
      setSuccess("Dépense enregistrée.");setLabel("");setAmount("");setDescription("");window.location.reload();
    }catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}
  }
  const total=initial.expenses.reduce((sum,item)=>sum+Number(item.amount),0);
  return <div className="expenses-page">
    <section className="catalog-heading"><div><p className="eyebrow">Suivi financier</p><h1>Dépenses</h1><p className="catalog-count">Enregistrez et consultez les charges de la boutique.</p></div></section>
    <section className="stock-kpis"><article><span>Dépenses affichées</span><strong>{initial.expenses.length}</strong></article><article><span>Total des dépenses affichées</span><strong>{formatXof(total)}</strong></article><article><span>Catégories actives</span><strong>{initial.categories.length}</strong></article></section>
    {canCreate?<section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Nouvelle opération</p><h2>Enregistrer une dépense</h2></div></div>
      <form className="expense-form" onSubmit={submit}>
        <label>Libellé<input required minLength={2} maxLength={180} value={label} onChange={e=>setLabel(e.target.value)} placeholder="Ex. Paiement de la facture d’électricité"/></label>
        <label>Catégorie<select required value={categoryId} onChange={e=>setCategoryId(e.target.value)}>{initial.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Montant (FCFA)<input required inputMode="numeric" pattern="[0-9]+" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Ex. 15000"/></label>
        <label>Moyen de paiement<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as typeof paymentMethod)}><option value="CASH">Espèces</option><option value="TMONEY">TMoney</option><option value="FLOOZ">Flooz</option></select></label>
        <label>Date<input required type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)}/></label>
        <label className="expense-description">Description (facultative)<input maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Détails complémentaires"/></label>
        <button className="catalog-primary-button" disabled={busy||!categoryId}>{busy?"Enregistrement…":"Enregistrer la dépense"}</button>
      </form>{error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
    </section>:null}
    <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Historique</p><h2>Dernières dépenses</h2></div><span>100 opérations récentes</span></div>
      <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th><th>Paiement</th><th>Enregistré par</th></tr></thead><tbody>
        {initial.expenses.map(e=><tr key={e.id}><td>{new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeZone:"Africa/Lome"}).format(new Date(e.expenseDate))}</td><td><strong>{e.label}</strong>{e.description?<small>{e.description}</small>:null}</td><td>{e.category}</td><td><strong>{formatXof(e.amount)}</strong></td><td>{e.paymentMethod==="CASH"?"Espèces":e.paymentMethod==="TMONEY"?"TMoney":"Flooz"}</td><td>{e.createdBy}</td></tr>)}
        {initial.expenses.length===0?<tr><td colSpan={6}>Aucune dépense enregistrée.</td></tr>:null}
      </tbody></table></div>
    </section>
  </div>;
}

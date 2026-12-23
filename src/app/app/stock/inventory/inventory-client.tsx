"use client";
import { useState,type FormEvent } from "react";
import { formatQuantity } from "@/lib/format";
type Product={id:string;name:string;reference:string;unit:string;quantityOnHand:string;alertThreshold:string;category:string};
type Inventory={id:string;reason:string;countedAt:Date|string;createdBy:string;itemCount:number;changedCount:number;variance:string;items:{product:string;reference:string;unit:string;systemQuantity:string;countedQuantity:string;variance:string}[]};
export default function InventoryClient({products,history}:{products:Product[];history:Inventory[]}){
 const [counts,setCounts]=useState<Record<string,string>>(()=>Object.fromEntries(products.map(p=>[p.id,p.quantityOnHand])));
 const [reason,setReason]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setError("");setSuccess("");
  try{const response=await fetch("/api/stock/inventory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason,items:products.map(p=>({productId:p.id,countedQuantity:counts[p.id]??p.quantityOnHand}))})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Inventaire impossible.");setSuccess(\`Inventaire enregistré : \${result.changedCount} référence(s) corrigée(s).\`);window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}
 }
 return <div className="inventory-page">
  <section className="catalog-heading"><div><p className="eyebrow">Comptage physique</p><h1>Inventaire</h1><p className="catalog-count">Comparez les quantités physiques au stock théorique et appliquez les écarts en une seule opération.</p></div></section>
  <section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Nouveau comptage</p><h2>Quantités constatées</h2></div><span>{products.length} références</span></div>
   <form onSubmit={submit} className="inventory-form">
    <label className="inventory-reason">Motif de l’inventaire<input required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ex. Inventaire mensuel du 23 décembre"/></label>
    <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Produit</th><th>Stock théorique</th><th>Quantité comptée</th><th>Écart estimé</th></tr></thead><tbody>
      {products.map(p=>{const raw=counts[p.id]??p.quantityOnHand;const valid=/^\d+(?:[.,]\d{1,3})?$/.test(raw);const variance=valid?Number(raw.replace(",","."))-Number(p.quantityOnHand):0;return <tr key={p.id}><td><strong>{p.name}</strong><small>{p.reference} · {p.category}</small></td><td>{formatQuantity(p.quantityOnHand)} {p.unit.toLowerCase()}</td><td><input className="inventory-count-input" aria-label={\`Quantité comptée pour \${p.name}\`} inputMode="decimal" value={raw} onChange={e=>setCounts(current=>({...current,[p.id]:e.target.value}))}/></td><td className={variance<0?"inventory-negative":variance>0?"inventory-positive":""}>{variance>0?"+":""}{valid?formatQuantity(String(variance)):"—"}</td></tr>;})}
      {products.length===0?<tr><td colSpan={4}>Aucun produit actif à inventorier.</td></tr>:null}
    </tbody></table></div>
    {error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
    <button className="catalog-primary-button" disabled={busy||products.length===0}>{busy?"Enregistrement…":"Valider l’inventaire et corriger le stock"}</button>
    <p className="cash-readonly">Les références sans écart ne génèrent aucun mouvement. Chaque correction est tracée dans l’historique et le journal d’audit.</p>
   </form>
  </section>
  <section className="stock-table-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Traçabilité</p><h2>Inventaires précédents</h2></div><span>{history.length} opérations</span></div>
   <div className="inventory-history">{history.map(item=><details className="inventory-history-item" key={item.id}><summary><div><strong>{new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(item.countedAt))}</strong><small>{item.reason} · {item.createdBy}</small></div><span>{item.changedCount}/{item.itemCount} écarts · {formatQuantity(item.variance)} unités</span></summary>
    <div className="stock-table-scroll"><table className="stock-table"><thead><tr><th>Produit</th><th>Théorique</th><th>Compté</th><th>Écart</th></tr></thead><tbody>{item.items.map((line,i)=><tr key={i}><td>{line.product}<small>{line.reference}</small></td><td>{formatQuantity(line.systemQuantity)}</td><td>{formatQuantity(line.countedQuantity)}</td><td>{formatQuantity(line.variance)}</td></tr>)}</tbody></table></div>
   </details>)}{history.length===0?<p className="sales-empty">Aucun inventaire réalisé.</p>:null}</div>
  </section>
 </div>;
}

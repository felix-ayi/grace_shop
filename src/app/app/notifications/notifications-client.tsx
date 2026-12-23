"use client";
import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
type Item={id:string;type:string;title:string;message:string;entityType:string|null;entityId:string|null;createdAt:Date|string;readAt:Date|string|null};
type Data={unreadCount:number;notifications:Item[]};
export default function NotificationsClient({initial}:{initial:Data}){
 const [items,setItems]=useState(initial.notifications);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function mark(id?:string){setBusy(true);setError("");try{const response=await fetch("/api/notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(id?{id}:{all:true})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Mise à jour impossible.");setItems(current=>current.map(item=>!id||item.id===id?{...item,readAt:new Date().toISOString()}:item));}catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy(false);}}
 return <div className="notifications-page">
  <section className="catalog-heading"><div><p className="eyebrow">Centre de suivi</p><h1>Notifications</h1><p className="catalog-count">{initial.unreadCount} notification(s) non lue(s)</p></div>{initial.unreadCount>0?<button className="catalog-secondary-button" type="button" disabled={busy} onClick={()=>void mark()}><CheckCheck size={16}/>Tout marquer comme lu</button>:null}</section>
  {error?<p className="sales-error" role="alert">{error}</p>:null}
  <section className="notifications-list">{items.map(item=><article className={\`notification-item \${item.readAt?"is-read":"is-unread"}\`} key={item.id}>
    <div className="notification-icon"><Bell size={17}/></div><div className="notification-copy"><div><strong>{item.title}</strong>{!item.readAt?<span className="notification-dot"/>:null}</div><p>{item.message}</p><small>{new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(item.createdAt))}</small></div>
    {!item.readAt?<button className="notification-read-button" type="button" disabled={busy} onClick={()=>void mark(item.id)}>Marquer comme lu</button>:null}
  </article>)}{items.length===0?<div className="stock-table-panel notifications-empty"><Bell size={26}/><strong>Vous êtes à jour</strong><span>Aucune notification pour le moment.</span></div>:null}</section>
 </div>;
}

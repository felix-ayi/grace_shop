"use client";
import { useState, type FormEvent } from "react";

type Role={key:string;label:string;description:string};
type User={id:string;username:string;fullName:string;status:"ACTIVE"|"DISABLED";createdAt:Date|string;lastLoginAt:Date|string|null;role:{key:string;label:string};sessions:{id:string;createdAt:Date|string;lastSeenAt:Date|string|null;expiresAt:Date|string;userAgent:string|null}[]};
type Data={roles:Role[];users:User[]};
export default function UsersClient({initial}:{initial:Data}){
 const [fullName,setFullName]=useState("");const [username,setUsername]=useState("");const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [roleKey,setRoleKey]=useState("EMPLOYEE");
 const [resetId,setResetId]=useState("");const [newPassword,setNewPassword]=useState("");const [newConfirm,setNewConfirm]=useState("");
 const [busy,setBusy]=useState("");const [error,setError]=useState("");const [success,setSuccess]=useState("");
 async function call(url:string,method:string,body:Record<string,string>,successText:string){
  setBusy(url);setError("");setSuccess("");
  try{const response=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Opération impossible.");setSuccess(successText);window.location.reload();}
  catch(e){setError(e instanceof Error?e.message:"Une erreur est survenue.");}finally{setBusy("");}
 }
 function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(password!==confirm){setError("Les deux mots de passe ne correspondent pas.");return;}
  void call("/api/users","POST",{fullName,username,password,roleKey},"Compte créé.");
 }
 function reset(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(newPassword!==newConfirm){setError("Les deux mots de passe ne correspondent pas.");return;}
  void call(\`/api/users/\${resetId}/password\`,"POST",{password:newPassword},"Mot de passe réinitialisé et sessions révoquées.");
 }
 async function update(user:User,body:Record<string,string>){await call(\`/api/users/\${user.id}\`,"PATCH",body,"Compte mis à jour.");}
 async function revoke(user:User){await call(\`/api/users/\${user.id}/sessions\`,"POST",{},"Sessions révoquées.");}
 return <div className="users-page">
  <section className="catalog-heading"><div><p className="eyebrow">Administration sécurisée</p><h1>Équipe et accès</h1><p className="catalog-count">Créez les comptes, attribuez les rôles et contrôlez les sessions actives.</p></div></section>
  {error?<p className="sales-error" role="alert">{error}</p>:null}{success?<p className="stock-feedback" role="status">{success}</p>:null}
  <section className="stock-operation-panel"><div className="stock-panel-heading"><div><p className="eyebrow">Nouveau collaborateur</p><h2>Créer un compte utilisateur</h2></div></div>
   <form className="user-create-form" onSubmit={create}>
    <label>Nom complet<input required minLength={2} maxLength={160} value={fullName} onChange={e=>setFullName(e.target.value)}/></label>
    <label>Identifiant<input required minLength={3} maxLength={80} pattern="[a-zA-Z0-9._-]+" value={username} onChange={e=>setUsername(e.target.value)} placeholder="ex. agnes.k"/></label>
    <label>Rôle<select value={roleKey} onChange={e=>setRoleKey(e.target.value)}>{initial.roles.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
    <label>Mot de passe (12 caractères minimum)<input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/></label>
    <label>Confirmer le mot de passe<input required type="password" minLength={12} maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password"/></label>
    <button className="catalog-primary-button" disabled={!!busy}>{busy==="/api/users"?"Création…":"Créer le compte"}</button>
   </form>
  </section>
  <section className="users-list"><div className="stock-panel-heading"><div><p className="eyebrow">Comptes existants</p><h2>Utilisateurs</h2></div><span>{initial.users.length} compte(s)</span></div>
   {initial.users.map(user=><article className="user-card" key={user.id}>
    <div className="user-card-top"><div><strong>{user.fullName}</strong><small>@{user.username} · {user.role.label}</small></div><span className={\`user-status user-status-\${user.status.toLowerCase()}\`}>{user.status==="ACTIVE"?"Actif":"Désactivé"}</span></div>
    <div className="user-card-meta"><span>Dernière connexion : {user.lastLoginAt?new Intl.DateTimeFormat("fr-TG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(user.lastLoginAt)):"Jamais"}</span><span>{user.sessions.length} session(s) active(s)</span></div>
    <div className="user-card-actions">
     <label>Rôle<select value={user.role.key} onChange={e=>void update(user,{action:"ROLE",roleKey:e.target.value})}>{initial.roles.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
     <button type="button" className="catalog-secondary-button" disabled={!!busy} onClick={()=>void update(user,{action:user.status==="ACTIVE"?"DISABLE":"ENABLE"})}>{user.status==="ACTIVE"?"Désactiver":"Réactiver"}</button>
     <button type="button" className="catalog-secondary-button" disabled={!!busy||user.sessions.length===0} onClick={()=>void revoke(user)}>Révoquer les sessions</button>
     <button type="button" className="catalog-secondary-button" onClick={()=>{setResetId(resetId===user.id?"":user.id);setNewPassword("");setNewConfirm("");}}>Réinitialiser le mot de passe</button>
    </div>
    {resetId===user.id?<form className="user-reset-form" onSubmit={reset}>
      <label>Nouveau mot de passe<input type="password" required minLength={12} maxLength={128} value={newPassword} onChange={e=>setNewPassword(e.target.value)} autoComplete="new-password"/></label>
      <label>Confirmer<input type="password" required minLength={12} maxLength={128} value={newConfirm} onChange={e=>setNewConfirm(e.target.value)} autoComplete="new-password"/></label>
      <button className="catalog-primary-button" disabled={!!busy}>Confirmer la réinitialisation</button>
     </form>:null}
    <details className="user-sessions"><summary>Consulter les sessions actives</summary>
      {user.sessions.length?user.sessions.map(session=><div key={session.id}><span>Ouverte le {new Intl.DateTimeFormat("fr-TG",{dateStyle:"short",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(session.createdAt))}</span><small>Dernière activité : {session.lastSeenAt?new Intl.DateTimeFormat("fr-TG",{dateStyle:"short",timeStyle:"short",timeZone:"Africa/Lome"}).format(new Date(session.lastSeenAt)):"Non renseignée"}</small><small>Appareil : {session.userAgent??"Navigateur non identifié"}</small></div>):<p>Aucune session active.</p>}
    </details>
   </article>)}
  </section>
 </div>;
}

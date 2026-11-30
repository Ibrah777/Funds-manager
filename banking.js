"use strict";
(()=>{
 const get=id=>document.getElementById(id);let busy=false,generation=0;
 function message(text,error=false){get("bank-sync-status").textContent=text;get("bank-sync-status").classList.toggle("error",error);}
 async function api(route,data={}){
  const res=await fetch("./api/bank/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),credentials:"same-origin",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(60000)});
  if(!(res.headers.get("content-type")||"").includes("application/json"))throw Error("Backend non disponible.");
  const value=await res.json();if(!res.ok)throw Error(value.error||"Requête impossible.");return value;
 }
 function clear(){get("bank-sync-results").hidden=true;get("bank-sync-accounts").replaceChildren();get("bank-sync-rows").replaceChildren();}
 function controls(s){get("bank-connect").hidden=!s.enabled;get("bank-read").hidden=!s.enabled||!s.registered;get("bank-disconnect").hidden=!s.enabled||!s.registered;}
 async function check(){const g=generation;clear();controls({});const s=await api("status");if(g!==generation)return;controls(s);message(s.enabled?"Sandbox disponible. Utilisez exclusivement les données fictives.":"Sandbox non configuré.");}
 async function run(fn){
  if(busy)return;busy=true;const buttons=[...get("bank-sync").querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);
  try{await fn();}catch(e){clear();message(e.message,true);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 get("bank-check").addEventListener("click",()=>run(check));
 get("bank-connect").addEventListener("click",()=>run(async()=>{
  if(!confirm("Ouvrir Powens sandbox avec un compte fictif ? N’utilisez pas de véritables identifiants bancaires."))return;
  const g=generation,r=await api("start");if(g!==generation)return;const u=new URL(r.url);if(u.origin!=="https://webview.powens.com")throw Error("Redirection invalide.");location.assign(u.href);
 }));
 get("bank-read").addEventListener("click",()=>run(async()=>{
  const g=generation;clear();const data=await api("snapshot");if(g!==generation)return;
  const accounts=get("bank-sync-accounts"),table=get("bank-sync-rows"),names=new Map(data.accounts.map(a=>[a.id,a.name]));
  for(const a of data.accounts){const row=el("div",undefined,"ledger-row"),label=el("div");label.append(el("strong",a.name),el("small",a.updated?"Mise à jour fournisseur : "+a.updated:"Date du solde inconnue"));row.append(label,el("strong",a.cents===null?"—":money(a.cents),"ledger-amount"));accounts.append(row);}
  for(const t of data.transactions.slice(0,500)){const row=el("tr");row.append(el("td",t.date),el("td",t.description),el("td",names.get(t.accountId)||"Compte"),el("td",money(t.cents),"right "+(t.cents<0?"negative":"positive")));table.append(row);}
  get("bank-sync-meta").textContent=data.accounts.length+" compte(s) EUR · "+data.transactions.length+" opération(s) comptabilisée(s) · affichage limité à 500 · lecture "+new Date(data.readAt).toLocaleString("fr-FR")+" · "+data.ignored.transactions+" ligne(s) exclue(s).";
  const c=data.changes;get("bank-sync-diff").textContent=c?(c.initial?"Première lecture de référence : "+c.added+" opération(s).":c.added+" nouvelle(s) · "+c.changed+" modifiée(s) · "+c.unchanged+" inchangée(s) · "+c.missing+" non retrouvée(s), sans suppression automatique."):"Comparaison indisponible : aucune référence mise à jour."; 
  get("bank-sync-results").hidden=false;
  message(data.connections.some(c=>c.state!==null)?"Une connexion requiert une action ou n’est pas à jour. Les données peuvent être anciennes.":data.accounts.length?"Données de démonstration récupérées.":"Aucun compte de test disponible ; la synchronisation initiale peut être en cours.");
 }));
 get("bank-disconnect").addEventListener("click",()=>run(async()=>{if(confirm("Supprimer l’utilisateur de test Powens et ses connexions ?")){await api("disconnect");await check();message("Connexions de test supprimées.");}}));
 window.addEventListener("funds-session-change",()=>{generation++;clear();controls({});message("Vérifiez la disponibilité après le changement de session.");});
 if(location.hash==="#bank-sync"&&sessionStorage.getItem("funds-bank-return")==="1"){sessionStorage.removeItem("funds-bank-return");run(check);}
})();

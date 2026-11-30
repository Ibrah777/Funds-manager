"use strict";
(()=>{
 const get=id=>document.getElementById(id);
 let revision=null,busy=false;
 const status=(message,error=false)=>{get("cloud-status").textContent=message;get("cloud-status").classList.toggle("error",error);};
 async function api(route,data={}){
  const response=await fetch("./api/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),credentials:"same-origin",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  if(!(response.headers.get("content-type")||"").includes("application/json"))throw Error("Serveur Funds Manager indisponible. Le mode local reste utilisable.");
  const result=await response.json();if(!response.ok)throw Error(result.error||"Requête impossible.");return result;
 }
 function signedOut(){window.dispatchEvent(new Event("funds-session-change"));revision=null;get("cloud-controls").hidden=true;get("cloud-auth").hidden=false;get("cloud-password").value="";}
 function displayBackup(info){revision=info.revision;get("cloud-backup-state").textContent=info.exists?"Dernière sauvegarde : "+new Date(info.updated).toLocaleString("fr-FR"):"Aucune sauvegarde serveur.";}
 async function check(){
  const s=await api("session");window.dispatchEvent(new Event("funds-session-change"));if(s.service!=="funds-manager")throw Error("Serveur incompatible.");
  get("cloud-register").hidden=!s.registration;get("cloud-auth").hidden=!!s.username;get("cloud-controls").hidden=!s.username;revision=null;
  if(s.username){get("cloud-identity").textContent="Connecté : "+s.username;displayBackup(await api("backup/status"));}
  status(s.username?"Session active.":"Serveur disponible. Connectez-vous ou restez en mode local.");
 }
 async function run(fn){
  if(busy)return;busy=true;const buttons=[...get("cloud").querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);
  try{await fn();}catch(e){status(e.message,true);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 get("cloud-check").addEventListener("click",()=>run(check));
 get("cloud-auth").addEventListener("submit",e=>{e.preventDefault();const mode=e.submitter?.value==="register"?"register":"login",password=get("cloud-password").value;get("cloud-password").value="";run(async()=>{await api(mode,{username:get("cloud-user").value,password});await check();});});
 get("cloud-upload").addEventListener("click",()=>run(async()=>{
  if(loadProblem)throw Error("Données locales illisibles. Restaurez d'abord une sauvegarde valide.");
  if(revision===null)throw Error("Actualisez le serveur.");
  if(!confirm("Envoyer une copie complète de vos données locales au serveur et remplacer la sauvegarde précédente ?"))return;
  displayBackup(await api("backup/write",{revision,data:validate(state)}));status("Sauvegarde serveur enregistrée.");
 }));
 get("cloud-restore").addEventListener("click",()=>run(async()=>{
  const result=await api("backup/read"),data=validate(result.data);
  if(!confirm("Remplacer toutes les données locales par cette sauvegarde serveur ? Exportez vos données locales avant cette action si nécessaire."))return;
  if(save(data,"Sauvegarde serveur restaurée.")){resetForm();for(const t of ["assets","debts","goals"])resetWealthForm(t);resetSchedule();status("Sauvegarde restaurée.");}
  await check();
 }));
 get("cloud-remove").addEventListener("click",()=>run(async()=>{if(revision===null)throw Error("Actualisez le serveur.");if(confirm("Supprimer la sauvegarde du serveur ? Les données locales ne seront pas modifiées.")){displayBackup(await api("backup/delete",{revision}));status("Sauvegarde serveur supprimée.");}}));
 get("cloud-logout").addEventListener("click",()=>run(async()=>{await api("logout");signedOut();status("Déconnecté. Les données locales sont conservées.");}));
 get("cloud-delete-account").addEventListener("submit",e=>{e.preventDefault();const password=get("cloud-delete-password").value;get("cloud-delete-password").value="";run(async()=>{if(confirm("Supprimer le compte serveur et sa sauvegarde ? Les données locales ne seront pas supprimées.")){await api("account/delete",{password});signedOut();status("Compte serveur supprimé.");}});});
})();

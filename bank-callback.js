"use strict";
(async()=>{
 const p=new URLSearchParams(location.search),status=document.getElementById("callback-status");
 const payload={state:p.get("state"),connectionId:p.get("connection_id"),error:p.get("error")};
 history.replaceState(null,"",location.pathname);
 try{
  const response=await fetch("./api/bank/finish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"same-origin",cache:"no-store",redirect:"error"});
  const data=await response.json();if(!response.ok||!data.accepted)throw Error(data.error||"Retour non validé.");
  status.textContent="Retour vérifié. Les opérations pourront être disponibles après la synchronisation de test.";
  sessionStorage.setItem("funds-bank-return","1");
 }catch(e){status.textContent="Connexion de test non confirmée. "+e.message+" Revenez dans Funds Manager et vérifiez votre session.";}
})();

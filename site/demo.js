"use strict";
(()=>{
 const btn=document.getElementById("load-example");
 btn.addEventListener("click",()=>{
  if(!confirm("Remplacer uniquement les données de cette démonstration par un exemple fictif ?"))return;
  const m=dateLocal().slice(0,7),rows=[];
  for(let offset=-3;offset<=0;offset++){
   const period=shiftMonth(m,offset);
   for(const [day,type,category,cents,description] of [[1,"income","Salaire",210000,"Salaire fictif"],[2,"expense","Logement",65000,"Loyer fictif"],[3,"expense","Abonnements",1299,"Spotify fictif"],[4,"expense","Alimentation",12500,"Courses fictives"],[5,"expense","Transport",4500,"Transport fictif"]]){
    if(offset===0&&period+"-"+String(day).padStart(2,"0")>dateLocal())continue;
    rows.push({id:"demo-"+period+"-"+day,type,category,cents,description,account:"Principal",date:period+"-"+String(day).padStart(2,"0"),transfer:false});
   }
  }
  const reference=shiftMonth(m,-4)+"-01";
  const data={...empty(),transactions:rows,accounts:[{id:"Principal",name:"Principal",cents:100000,date:reference},{id:"Épargne fictive",name:"Épargne fictive",cents:300000,date:reference}],budgets:[{month:m,category:"Alimentation",cents:30000},{month:m,category:"Transport",cents:10000}],goals:[{id:"demo-goal",name:"Voyage fictif",target:200000,saved:140000,deadline:shiftMonth(m,6)+"-01"}],debts:[{id:"demo-debt",name:"Prêt fictif",cents:50000,payment:5000,date:dateLocal()}],schedule:[{id:"demo-schedule",name:"Facture fictive",type:"expense",cents:3500,date:shiftMonth(m,1)+"-10",settled:false}]};
  if(save(data,"Exemple fictif chargé.",true)){document.getElementById("month").value=m;document.getElementById("account-filter").value="";resetAllEditors();}
 });
})();

"use strict";
function validateWealth(data){
 const output={accounts:[],assets:[],debts:[],goals:[]};
 const text=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.length<=n;
 const money=(x,min=0)=>Number.isSafeInteger(x)&&x>=min&&x<=10000000000;
 const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 for(const type of Object.keys(output)){
   const list=data[type]===undefined?[]:data[type];
   if(!Array.isArray(list)||list.length>1000)throw Error("Données de patrimoine invalides.");
   const ids=new Set();
   for(const x of list){
     if(!x||!text(x.id,100)||ids.has(x.id)||!text(x.name,60))throw Error("Nom ou identifiant invalide.");
     ids.add(x.id);
     if(type==="accounts"){
       if(x.id!==x.name||!money(x.cents,-10000000000)||!date(x.date))throw Error("Solde de référence invalide.");
       output[type].push({id:x.id,name:x.name,cents:x.cents,date:x.date});
     }else if(type==="assets"){
       if(!money(x.cents)||!date(x.date))throw Error("Valeur d’actif invalide.");
       output[type].push({id:x.id,name:x.name,cents:x.cents,date:x.date});
     }else if(type==="debts"){
       if(!money(x.cents)||!date(x.date)||!money(x.payment))throw Error("Dette invalide.");
       output[type].push({id:x.id,name:x.name,cents:x.cents,date:x.date,payment:x.payment});
     }else{
       if(!money(x.target,1)||!money(x.saved)||!(x.deadline===""||date(x.deadline)))throw Error("Objectif invalide.");
       output[type].push({id:x.id,name:x.name,target:x.target,saved:x.saved,deadline:x.deadline});
     }
   }
 }
 return output;
}

function accountBalances(accounts,transactions,today){
 const names=new Set([...accounts.map(a=>a.name),...transactions.map(t=>t.account||"Principal")]);
 const changes=new Map(),refs=new Map(accounts.map(a=>[a.name,a]));
 for(const t of transactions){
   const name=t.account||"Principal",ref=refs.get(name);
   if(!ref||t.date<=ref.date||t.date>today)continue;
   changes.set(name,(changes.get(name)||0)+(t.type==="income"?t.cents:-t.cents));
 }
 return [...names].sort((a,b)=>a.localeCompare(b,"fr")).map(name=>{
   const ref=refs.get(name);
   return {name,reference:ref||null,cents:ref&&ref.date<=today?ref.cents+(changes.get(name)||0):null};
 });
}

function wealthSummary(wealth,transactions,today){
 const balances=accountBalances(wealth.accounts,transactions,today);
 const known=balances.filter(a=>a.cents!==null);
 const assets=wealth.assets.filter(a=>a.date<=today),debts=wealth.debts.filter(a=>a.date<=today);
 const sum=(rows,fn)=>rows.reduce((s,x)=>s+fn(x),0);
 const cash=sum(known,a=>a.cents);
 const external=sum(assets,a=>a.cents),debt=sum(debts,a=>a.cents);
 const complete=balances.every(a=>a.cents!==null)&&assets.length===wealth.assets.length&&debts.length===wealth.debts.length;
 const hasData=known.length+assets.length+debts.length>0;
 return {balances,cash,external,debt,net:cash+external-debt,complete,hasData,unknown:balances.length-known.length,monthlyPayments:sum(debts,a=>a.payment)};
}

function goalProgress(goal,today){
 const remaining=Math.max(0,goal.target-goal.saved);
 const days=goal.deadline?Math.round((Date.parse(goal.deadline)-Date.parse(today))/86400000):null;
 return {remaining,ratio:goal.saved/goal.target,days,monthly:days!==null&&days>0?Math.ceil(remaining/Math.max(1,Math.ceil(days/30.4375))):null};
}
if(typeof module!=="undefined")module.exports={validateWealth,accountBalances,wealthSummary,goalProgress};

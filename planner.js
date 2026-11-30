"use strict";
function validateSchedule(data){
 const rows=data.schedule===undefined?[]:data.schedule;
 if(!Array.isArray(rows)||rows.length>5000)throw Error("Calendrier invalide.");
 const ids=new Set();
 return rows.map(x=>{
  if(!x||typeof x.id!=="string"||!x.id||x.id.length>100||ids.has(x.id)||typeof x.name!=="string"||!x.name.trim()||x.name.length>120||!["income","expense"].includes(x.type)||!Number.isSafeInteger(x.cents)||x.cents<=0||x.cents>10000000000||typeof x.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date||typeof x.settled!=="boolean")throw Error("Échéance invalide.");
  ids.add(x.id);return {id:x.id,name:x.name,type:x.type,cents:x.cents,date:x.date,settled:x.settled};
 });
}

function lastOfMonth(month){
 const [y,m]=month.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m,0);return d.toISOString().slice(0,10);
}

function monthDays(month){
 const [y,m]=month.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m-1,1);
 return {offset:(d.getUTCDay()+6)%7,days:Number(lastOfMonth(month).slice(-2))};
}

function projectCash(start,schedule,today,end){
 const items=schedule.filter(x=>!x.settled&&x.date>=today&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
 let balance=start,min=start,income=0,expense=0;const points=[];
 for(let i=0;i<items.length;){
  const date=items[i].date;let delta=0;
  while(i<items.length&&items[i].date===date){const x=items[i++];if(x.type==="income"){income+=x.cents;delta+=x.cents;}else{expense+=x.cents;delta-=x.cents;}}
  if(balance!==null){balance+=delta;min=Math.min(min,balance);}
  points.push({date,delta,balance});
 }
 return {balance,min,income,expense,points,overdue:schedule.filter(x=>!x.settled&&x.date<today).length};
}

function loanSchedule(principal,annualRate,months){
 if(!Number.isSafeInteger(principal)||principal<=0||principal>10000000000||!Number.isFinite(annualRate)||annualRate<0||annualRate>100||!Number.isInteger(months)||months<1||months>600)throw Error("Paramètres de crédit invalides.");
 const r=annualRate/1200;
 const payment=Math.max(1,Math.round(r?principal*r/(-Math.expm1(-months*Math.log1p(r))):principal/months));
 let remaining=principal,totalInterest=0,totalPaid=0;const rows=[];
 for(let i=1;i<=months&&remaining>0;i++){
  const interest=Math.round(remaining*r);
  const due=i===months?remaining+interest:Math.min(remaining+interest,Math.max(interest+1,payment));
  const capital=due-interest;remaining-=capital;totalInterest+=interest;totalPaid+=due;
  rows.push({month:i,payment:due,interest,capital,remaining});
 }
 return {payment:rows[0].payment,totalInterest,totalPaid,rows};
}

function savingsProjection(initial,contribution,annualRate,months){
 if(![initial,contribution].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000000)||!Number.isFinite(annualRate)||annualRate< -99||annualRate>100||!Number.isInteger(months)||months<1||months>600)throw Error("Paramètres d’épargne invalides.");
 const r=Math.expm1(Math.log1p(annualRate/100)/12);
 let value=initial;const rows=[];
 for(let i=1;i<=months;i++){
  value=Math.round(value*(1+r))+contribution;
  if(!Number.isSafeInteger(value)||value>100000000000000)throw Error("Résultat trop élevé pour une simulation fiable.");
  rows.push({month:i,value,contributed:initial+contribution*i});
 }
 const invested=initial+contribution*months;
 return {value,invested,gain:value-invested,rows};
}
if(typeof module!=="undefined")module.exports={validateSchedule,lastOfMonth,monthDays,projectCash,loanSchedule,savingsProjection};

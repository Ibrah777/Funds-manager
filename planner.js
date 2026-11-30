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
const currencyDigits={"EUR":2,"USD":2,"GBP":2,"CHF":2,"JPY":0,"CAD":2,"AUD":2,"CNY":2,"KRW":0,"BRL":2,"SEK":2,"NOK":2,"PLN":2,"INR":2};
function currencyMinor(text,code){
 if(!Object.hasOwn(currencyDigits,code))throw Error("Devise inconnue.");
 const digits=currencyDigits[code],s=String(text).trim().replace(",",".");
 if(!/^-?\d+(?:\.\d+)?$/.test(s)||((s.split(".")[1]||"").length>digits))throw Error("Montant incompatible avec la précision de la devise.");
 const [whole,fraction=""]=s.replace(/^-/,"").split(".");
 const n=(Number(whole)*10**digits+Number(fraction.padEnd(digits,"0")||0))*(s.startsWith("-")?-1:1);
 if(!Number.isSafeInteger(n)||Math.abs(n)>10000000000)throw Error("Montant hors limites.");
 return n;
}

function currencyEUR(minor,code,rate){
 if(!Object.hasOwn(currencyDigits,code)||!Number.isSafeInteger(minor)||Math.abs(minor)>10000000000||!Number.isFinite(rate)||rate<=0||rate>1000000)throw Error("Montant ou taux invalide.");
 const cents=Math.round(Math.abs(minor)/10**currencyDigits[code]*rate*100)*Math.sign(minor);
 if(!Number.isSafeInteger(cents)||Math.abs(cents)>10000000000)throw Error("Contre-valeur hors limites.");
 return cents;
}

function renewalDate(date,months,anchor){
 const [y,m]=date.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m-1+months,1);
 const end=new Date(0);end.setUTCFullYear(d.getUTCFullYear(),d.getUTCMonth()+1,0);
 d.setUTCDate(Math.min(anchor,end.getUTCDate()));return d.toISOString().slice(0,10);
}

function validateExtras(data){
 const output={foreignAccounts:[],subscriptions:[]};
 const text=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 for(const type of Object.keys(output)){
  const rows=data[type]===undefined?[]:data[type],ids=new Set();
  if(!Array.isArray(rows)||rows.length>1000)throw Error("Données de devises ou abonnements invalides.");
  for(const x of rows){
   if(!x||!text(x.id,100)||ids.has(x.id)||!text(x.name,60))throw Error("Identifiant ou nom invalide.");
   ids.add(x.id);
   if(type==="foreignAccounts"){
    if(x.currency==="EUR"||!Object.hasOwn(currencyDigits,x.currency)||!date(x.date))throw Error("Compte en devise invalide.");
    currencyEUR(x.minor,x.currency,x.rate);
    output[type].push({id:x.id,name:x.name,currency:x.currency,minor:x.minor,rate:x.rate,date:x.date});
   }else{
    if(!Number.isSafeInteger(x.cents)||x.cents<=0||x.cents>10000000000||![1,3,6,12].includes(x.interval)||!date(x.next)||!Number.isInteger(x.anchor)||x.anchor<1||x.anchor>31||!["active","paused","cancelled"].includes(x.status)||!text(x.account,60))throw Error("Abonnement invalide.");
    output[type].push({id:x.id,name:x.name,cents:x.cents,interval:x.interval,next:x.next,anchor:x.anchor,status:x.status,account:x.account});
   }
  }
 }
 return output;
}

function subscriptionTotals(rows,today){
 const active=rows.filter(x=>x.status==="active"),annual=active.reduce((s,x)=>s+x.cents*(12/x.interval),0);
 return {annual,monthly:Math.round(annual/12),overdue:active.filter(x=>x.next<today).length,upcoming:active.filter(x=>x.next>=today&&x.next.slice(0,7)===today.slice(0,7)).reduce((s,x)=>s+x.cents,0)};
}
function parseReceiptText(raw){
 const lines=String(raw||"").slice(0,20000).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,250);
 const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const totals=[],dates=new Set();
 const foreign=lines.some(l=>/\b(?:USD|GBP|CHF|JPY|CAD|AUD|CNY|KRW|BRL|SEK|NOK|PLN|INR)\b|[$£¥]/i.test(l));
 for(const line of lines){
  const n=normalize(line);
  if(!/\b(?:sous[\s-]*total|sub[\s-]*total|total\s+(?:ht|tva|tax|remise|articles)|tva|monnaie|change|rendu|economies|discount)\b/.test(n)&&/\b(?:total\s+(?:ttc|a payer|du|paid)|net a payer|montant\s+(?:paye|total|debite)|grand total|amount due|total)\b/.test(n)){
   const matches=[...line.matchAll(/(?:^|[^\d.,-])(\d{1,7}(?:[ \u00a0\u202f]\d{3})*[,.]\d{2})(?![\d.,])/g)];
   if(matches.length===1){const cents=Math.round(Number(matches[0][1].replace(/[ \u00a0\u202f]/g,"").replace(",","."))*100);if(Number.isSafeInteger(cents)&&cents>0&&cents<=10000000000)totals.push({cents,strong:/\b(?:ttc|a payer|net a payer|grand total|amount due|montant paye)\b/.test(n)});}
  }
  for(const m of line.matchAll(/\b(?:(\d{4})[-/](\d{2})[-/](\d{2})|(\d{2})[./-](\d{2})[./-](\d{4}))\b/g)){
   const date=m[1]?m[1]+"-"+m[2]+"-"+m[3]:m[6]+"-"+m[5]+"-"+m[4];
   if(Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date)dates.add(date);
  }
 }
 const strong=totals.filter(t=>t.strong),values=[...new Set((strong.length?strong:totals).map(t=>t.cents))];
 const merchant=lines.slice(0,6).find(l=>/[a-zÀ-ÿ]{3}/i.test(l)&&!/\b(?:ticket|receipt|facture|date|siret|tva|total|bienvenue|merci|www|tel|telephone)\b/i.test(l)&&!/\d{4}/.test(l))||"";
 return {merchant:merchant.slice(0,120),date:dates.size===1?[...dates][0]:"",cents:!foreign&&values.length===1?values[0]:null,candidates:values.slice(0,10),foreign,ambiguous:values.length>1||dates.size>1};
}
if(typeof module!=="undefined")module.exports={validateSchedule,lastOfMonth,monthDays,projectCash,loanSchedule,savingsProjection,currencyMinor,currencyEUR,renewalDate,validateExtras,subscriptionTotals,parseReceiptText};
